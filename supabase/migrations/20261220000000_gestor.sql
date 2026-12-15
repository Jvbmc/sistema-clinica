-- Etapa 5: gestor (indicadores, usuários e papéis, auditoria) e proteção das contas de demonstração.

-- Contas de demonstração ----------------------------------------------------
-- As senhas são públicas, então essas contas não podem dar papéis a ninguém nem ser alteradas.
alter table perfis add column demo boolean not null default false;
update perfis set demo = true where id in (select id from auth.users where email like '%@demo.clinica');

create function sou_demo() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select demo from perfis where id = auth.uid()), false)
$$;

drop policy "gestor gerencia perfis" on perfis;
create policy "gestor gerencia perfis" on perfis for all to authenticated
  using (meu_papel() = 'gestor' and not sou_demo())
  with check (meu_papel() = 'gestor' and not sou_demo() and not demo);

create function protege_demo() returns trigger
language plpgsql as $$
begin
  if auth.uid() is not null and old.demo then
    raise exception 'Contas de demonstração não podem ser alteradas.' using errcode = '42501';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;

create trigger protege_demo before update or delete on perfis
for each row execute function protege_demo();

-- Gestor nunca rebaixa o próprio papel (ficaria sem acesso para desfazer).
create function protege_proprio_papel() returns trigger
language plpgsql as $$
begin
  if auth.uid() = old.id and (tg_op = 'DELETE' or new.papel is distinct from old.papel) then
    raise exception 'Você não pode mudar o próprio papel.' using errcode = '42501';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;

create trigger protege_proprio_papel before update or delete on perfis
for each row execute function protege_proprio_papel();

-- Funções só do gestor ---------------------------------------------------------
create function exige_gestor(p_real boolean default false) returns void
language plpgsql stable as $$
begin
  if meu_papel() is distinct from 'gestor' or (p_real and sou_demo()) then
    raise exception 'Apenas o gestor da clínica acessa isto.' using errcode = '42501';
  end if;
end $$;

-- Indicadores só com números agregados: o gestor não lê conteúdo clínico nem identifica pacientes.
create function indicadores(p_dias int default 30) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  desde timestamptz := now() - make_interval(days => p_dias);
  fuso constant text := 'America/Sao_Paulo';
begin
  perform exige_gestor();
  return jsonb_build_object(
    'dias', p_dias,
    'por_dia', coalesce((
      select jsonb_agg(jsonb_build_object('dia', dia, 'atendimentos', n) order by dia)
      from (select (inicio at time zone fuso)::date as dia, count(*) as n
            from agendamentos where status = 'concluido' and inicio >= desde group by 1) d), '[]'),
    'consultas_passadas', (select count(*) from agendamentos
                           where inicio >= desde and inicio < now() and status <> 'cancelado'),
    'faltas', (select count(*) from agendamentos where inicio >= desde and status = 'faltou'),
    'espera_media_min', (
      select round(avg(extract(epoch from (a.criado_em - g.chegada_em)) / 60))
      from atendimentos a join agendamentos g on g.id = a.agendamento_id
      where a.adendo_de is null and g.chegada_em is not null and g.inicio >= desde and a.criado_em > g.chegada_em),
    'riscos', coalesce((
      select jsonb_object_agg(risco, n)
      from (select t.risco, count(*) as n from triagens t where t.criada_em >= desde group by 1) r), '{}')
  );
end $$;

-- Auditoria de prontuário com nomes (a finalidade da auditoria é justamente saber quem viu quem).
create function auditoria_prontuarios(p_limite int default 200)
returns table (quando timestamptz, quem text, papel papel, paciente text)
language plpgsql stable security definer set search_path = public as $$
begin
  perform exige_gestor();
  return query
    select a.quando, p.nome, p.papel, pa.nome
    from auditoria a
    left join perfis p on p.id = a.usuario_id
    left join pacientes pa on pa.id::text = a.registro_id
    where a.acao = 'abrir_prontuario'
    order by a.quando desc
    limit least(p_limite, 1000);
end $$;

-- Contas da equipe criadas pela tela de login e ainda sem papel.
-- Só o gestor real: o de demonstração não vê e-mails de pessoas de verdade.
create function contas_sem_papel()
returns table (id uuid, email text, nome text, criado_em timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  perform exige_gestor(p_real => true);
  return query
    select u.id, u.email::text, u.raw_user_meta_data ->> 'nome', u.created_at
    from auth.users u
    where not exists (select 1 from perfis p where p.id = u.id)
    order by u.created_at;
end $$;

revoke execute on function indicadores, auditoria_prontuarios, contas_sem_papel, exige_gestor, sou_demo from public, anon;
grant execute on function indicadores, auditoria_prontuarios, contas_sem_papel, sou_demo to authenticated;

-- Agenda de demonstração renovada todo dia ----------------------------------------
-- Insere a agenda do dia para os pacientes fictícios, se ainda não houver. Só insere, nunca apaga.
create function agenda_demo(p_dia date default (now() at time zone 'America/Sao_Paulo')::date) returns int
language plpgsql security definer set search_path = public as $$
declare
  h constant text := 'America/Sao_Paulo';
  andre constant uuid := '00000000-0000-0000-0000-000000000003';
  beatriz constant uuid := '00000000-0000-0000-0000-000000000006';
  enf constant uuid := '00000000-0000-0000-0000-000000000002';
  r record;
begin
  if not exists (select 1 from agendamentos g
                 where g.paciente_id::text like '10000000-%' and (g.inicio at time zone h)::date = p_dia) then
  for r in select * from (values
    ('10000000-0000-0000-0000-000000000002'::uuid, andre,   '08:00'::time, 'aguardando'::status_agendamento, 'verde'::risco, 'Controle de pressão'),
    ('10000000-0000-0000-0000-000000000008', andre,   '08:30', 'aguardando', 'vermelho', 'Dor de cabeça forte e tontura'),
    ('10000000-0000-0000-0000-000000000003', andre,   '09:00', 'aguardando', 'amarelo', 'Febre e dor de garganta há 2 dias'),
    ('10000000-0000-0000-0000-000000000005', andre,   '09:30', 'chegou', null, null),
    ('10000000-0000-0000-0000-000000000004', andre,   '10:00', 'chegou', null, null),
    ('10000000-0000-0000-0000-000000000006', andre,   '10:30', 'agendado', null, null),
    ('10000000-0000-0000-0000-000000000001', beatriz, '09:00', 'aguardando', 'azul', 'Retorno com exames'),
    ('10000000-0000-0000-0000-000000000007', beatriz, '10:00', 'agendado', null, null)
  ) as v(paciente, medico, hora, status, risco, queixa) loop
    with novo as (
      insert into agendamentos (paciente_id, profissional_id, inicio, fim, status, chegada_em)
      values (r.paciente, r.medico, (p_dia + r.hora) at time zone h, (p_dia + r.hora + interval '30 minutes') at time zone h,
              r.status, case when r.status <> 'agendado' then (p_dia + r.hora - interval '10 minutes') at time zone h end)
      on conflict do nothing
      returning id, chegada_em
    )
    insert into triagens (agendamento_id, pressao_sistolica, pressao_diastolica, freq_cardiaca, saturacao, temperatura, queixa, risco, feita_por, criada_em)
    select id,
           case r.risco when 'vermelho' then 185 else 130 end, case r.risco when 'vermelho' then 115 else 85 end,
           case r.risco when 'vermelho' then 102 else 80 end, case r.risco when 'amarelo' then 93 else 97 end,
           case r.risco when 'amarelo' then 38.6 else 36.6 end,
           r.queixa, r.risco, enf, chegada_em + interval '5 minutes'
    from novo where r.risco is not null;
  end loop;
  end if;
  return (select count(*) from agendamentos g where g.paciente_id::text like '10000000-%' and (g.inicio at time zone h)::date = p_dia);
end $$;

revoke execute on function agenda_demo from public, anon, authenticated;

-- Agendamento diário (onde houver pg_cron, como no Supabase): agenda nova às 06:00 e senhas de demonstração
-- restauradas a cada 15 minutos, caso algum visitante as troque.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('agenda-demo', '0 9 * * *', 'select public.agenda_demo()');
    perform cron.schedule('senhas-demo', '*/15 * * * *',
      $c$update auth.users set encrypted_password = extensions.crypt('demo1234', extensions.gen_salt('bf'))
         where email like '%@demo.clinica'$c$);
  end if;
end $$;
