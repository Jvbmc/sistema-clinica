-- Esquema completo da primeira versão: tabelas, regras e permissões (RLS).
-- As regras ficam no banco: a tela só mostra o que o banco já deixa ver.

create extension if not exists btree_gist with schema extensions;

create type papel as enum ('recepcao', 'enfermagem', 'medico', 'paciente', 'gestor');
create type status_agendamento as enum (
  'agendado', 'chegou', 'em_triagem', 'aguardando', 'em_atendimento', 'concluido', 'faltou', 'cancelado'
);
create type risco as enum ('vermelho', 'amarelo', 'verde', 'azul');

-- Tabelas ----------------------------------------------------------------

create table perfis (
  id uuid primary key references auth.users on delete cascade,
  nome text not null,
  papel papel not null,
  registro_profissional text
);

create table pacientes (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  cpf text not null unique check (cpf ~ '^\d{11}$'),
  cns text unique check (cns ~ '^\d{15}$'),
  nascimento date not null,
  sexo text not null check (sexo in ('F', 'M', 'I')),
  telefone text,
  email text,
  usuario_id uuid unique references auth.users on delete set null
);

create table agendamentos (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references pacientes,
  profissional_id uuid not null references perfis,
  inicio timestamptz not null,
  fim timestamptz not null check (fim > inicio),
  status status_agendamento not null default 'agendado',
  chegada_em timestamptz, -- base da fila e do tempo de espera
  -- Agenda sem conflito: o mesmo profissional não tem dois horários sobrepostos.
  constraint agenda_sem_conflito exclude using gist (
    profissional_id with =, tstzrange(inicio, fim) with &&
  ) where (status not in ('cancelado', 'faltou'))
);

create table triagens (
  id uuid primary key default gen_random_uuid(),
  agendamento_id uuid not null unique references agendamentos,
  pressao_sistolica int check (pressao_sistolica between 40 and 300),
  pressao_diastolica int check (pressao_diastolica between 20 and 200),
  freq_cardiaca int check (freq_cardiaca between 20 and 250),
  freq_respiratoria int check (freq_respiratoria between 4 and 80),
  temperatura numeric(3, 1) check (temperatura between 30 and 45),
  saturacao int check (saturacao between 50 and 100),
  peso numeric(5, 1) check (peso > 0),
  altura numeric(3, 2) check (altura > 0),
  queixa text not null,
  risco risco not null,
  feita_por uuid not null default auth.uid() references perfis,
  criada_em timestamptz not null default now()
);

create table atendimentos (
  id uuid primary key default gen_random_uuid(),
  agendamento_id uuid references agendamentos,
  paciente_id uuid not null references pacientes,
  medico_id uuid not null default auth.uid() references perfis,
  anamnese text not null default '',
  exame_fisico text not null default '',
  conduta text not null default '',
  cids text[] not null default '{}',
  adendo_de uuid references atendimentos, -- correção de atendimento assinado
  criado_em timestamptz not null default now(),
  assinado_em timestamptz
);

create table exames (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references pacientes,
  nome text not null,
  valor numeric not null,
  unidade text not null,
  referencia text,
  data date not null
);

create table cid10 (
  codigo text primary key,
  descricao text not null
);

create table auditoria (
  id bigint generated always as identity primary key,
  usuario_id uuid,
  acao text not null,
  tabela text not null,
  registro_id text,
  quando timestamptz not null default now()
);

create index on agendamentos (profissional_id, inicio);
create index on agendamentos (paciente_id);
create index on atendimentos (paciente_id);
create index on exames (paciente_id, data);
create index on auditoria (quando desc);

-- Quem é o usuário atual (security definer evita recursão nas políticas) ----

create function meu_papel() returns papel
language sql stable security definer set search_path = public as $$
  select papel from perfis where id = auth.uid()
$$;

create function meu_paciente_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from pacientes where usuario_id = auth.uid()
$$;

-- Atendimento assinado não muda -------------------------------------------

create function bloqueia_assinado() returns trigger
language plpgsql as $$
begin
  if old.assinado_em is not null then
    raise exception 'Atendimento assinado não pode ser alterado; registre um adendo.';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;

create trigger atendimento_assinado_imutavel
before update or delete on atendimentos
for each row execute function bloqueia_assinado();

-- Auditoria de toda escrita -------------------------------------------------

create function audita() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into auditoria (usuario_id, acao, tabela, registro_id)
  values (
    auth.uid(), lower(tg_op), tg_table_name,
    to_jsonb(case when tg_op = 'DELETE' then old else new end) ->> 'id'
  );
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['perfis', 'pacientes', 'agendamentos', 'triagens', 'atendimentos', 'exames'] loop
    execute format('create trigger audita after insert or update or delete on %I for each row execute function audita()', t);
  end loop;
end $$;

-- Leitura do prontuário: só por aqui, e sempre registrada (LGPD) -------------

create function abrir_prontuario(p_paciente uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if meu_papel() is distinct from 'medico' then
    raise exception 'Apenas médicos abrem prontuário.' using errcode = '42501';
  end if;

  insert into auditoria (usuario_id, acao, tabela, registro_id)
  values (auth.uid(), 'abrir_prontuario', 'pacientes', p_paciente::text);

  return jsonb_build_object(
    'paciente', (select to_jsonb(p) from pacientes p where p.id = p_paciente),
    'atendimentos', coalesce((select jsonb_agg(to_jsonb(a) order by a.criado_em desc)
                              from atendimentos a where a.paciente_id = p_paciente), '[]'),
    'triagens', coalesce((select jsonb_agg(to_jsonb(t) order by t.criada_em desc)
                          from triagens t join agendamentos g on g.id = t.agendamento_id
                          where g.paciente_id = p_paciente), '[]'),
    'exames', coalesce((select jsonb_agg(to_jsonb(e) order by e.data)
                        from exames e where e.paciente_id = p_paciente), '[]')
  );
end $$;

-- Paciente cancela a própria consulta (sem poder mexer em mais nada dela) ----

create function cancelar_consulta(p_agendamento uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update agendamentos set status = 'cancelado'
  where id = p_agendamento and paciente_id = meu_paciente_id() and status = 'agendado';
  if not found then
    raise exception 'Consulta não encontrada ou não pode mais ser cancelada.' using errcode = '42501';
  end if;
end $$;

revoke execute on function abrir_prontuario, cancelar_consulta, meu_papel, meu_paciente_id from public, anon;
grant execute on function abrir_prontuario, cancelar_consulta, meu_papel, meu_paciente_id to authenticated;

-- RLS: uma política por papel ----------------------------------------------

alter table perfis enable row level security;
alter table pacientes enable row level security;
alter table agendamentos enable row level security;
alter table triagens enable row level security;
alter table atendimentos enable row level security;
alter table exames enable row level security;
alter table cid10 enable row level security;
alter table auditoria enable row level security;

-- perfis: nomes de profissionais não são sigilosos; só o gestor altera.
create policy "todos leem perfis" on perfis for select to authenticated using (true);
create policy "gestor gerencia perfis" on perfis for all to authenticated
  using (meu_papel() = 'gestor') with check (meu_papel() = 'gestor');

-- pacientes
create policy "equipe lê pacientes" on pacientes for select to authenticated
  using (meu_papel() in ('recepcao', 'enfermagem', 'medico'));
create policy "paciente lê o próprio cadastro" on pacientes for select to authenticated
  using (usuario_id = auth.uid());
create policy "recepção cadastra" on pacientes for insert to authenticated
  with check (meu_papel() = 'recepcao');
create policy "recepção edita cadastro" on pacientes for update to authenticated
  using (meu_papel() = 'recepcao') with check (meu_papel() = 'recepcao');

-- agendamentos (sem conteúdo clínico; o gestor lê para os indicadores)
create policy "equipe lê agenda" on agendamentos for select to authenticated
  using (meu_papel() in ('recepcao', 'enfermagem', 'medico', 'gestor'));
create policy "paciente lê as próprias consultas" on agendamentos for select to authenticated
  using (paciente_id = meu_paciente_id());
create policy "recepção agenda" on agendamentos for insert to authenticated
  with check (meu_papel() = 'recepcao');
create policy "equipe muda status" on agendamentos for update to authenticated
  using (meu_papel() in ('recepcao', 'enfermagem', 'medico'))
  with check (meu_papel() in ('recepcao', 'enfermagem', 'medico'));

-- triagens
create policy "enfermagem e médico leem triagens" on triagens for select to authenticated
  using (meu_papel() in ('enfermagem', 'medico'));
create policy "enfermagem registra triagem" on triagens for insert to authenticated
  with check (meu_papel() = 'enfermagem' and feita_por = auth.uid());
create policy "enfermagem corrige a própria triagem" on triagens for update to authenticated
  using (meu_papel() = 'enfermagem' and feita_por = auth.uid())
  with check (meu_papel() = 'enfermagem' and feita_por = auth.uid());

-- atendimentos: o médico lê direto só os que ele mesmo escreveu;
-- o histórico do paciente vem de abrir_prontuario, que registra a leitura.
create policy "médico lê os próprios atendimentos" on atendimentos for select to authenticated
  using (meu_papel() = 'medico' and medico_id = auth.uid());
create policy "médico registra atendimento" on atendimentos for insert to authenticated
  with check (meu_papel() = 'medico' and medico_id = auth.uid());
create policy "médico edita o próprio rascunho" on atendimentos for update to authenticated
  using (meu_papel() = 'medico' and medico_id = auth.uid())
  with check (meu_papel() = 'medico' and medico_id = auth.uid());
create policy "paciente lê os próprios atendimentos assinados" on atendimentos for select to authenticated
  using (paciente_id = meu_paciente_id() and assinado_em is not null);

-- exames
create policy "paciente lê os próprios exames" on exames for select to authenticated
  using (paciente_id = meu_paciente_id());
create policy "médico lança exames" on exames for insert to authenticated
  with check (meu_papel() = 'medico');

-- cid10: tabela pública de referência
create policy "todos leem cid10" on cid10 for select to authenticated using (true);

-- auditoria: só leitura, só gestor. Escrita só pelos triggers e funções acima.
create policy "gestor lê auditoria" on auditoria for select to authenticated
  using (meu_papel() = 'gestor');
