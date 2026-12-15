-- Cadastro do paciente pela tela de login.
-- CPF novo: a conta já nasce com ficha própria.
-- CPF que já existe na clínica: vira um pedido de vínculo, que a recepção aprova
-- depois de conferir a identidade. Sem isso, quem soubesse um CPF leria o prontuário de outra pessoa.

create function cpf_valido(c text) returns boolean
language plpgsql immutable as $$
declare s int; n int; i int;
begin
  if c !~ '^\d{11}$' or c ~ '^(\d)\1{10}$' then return false; end if;
  for n in 9..10 loop -- n = quantos dígitos entram no cálculo do próximo dígito verificador
    s := 0;
    for i in 1..n loop s := s + substr(c, i, 1)::int * (n + 2 - i); end loop;
    if (case when s % 11 < 2 then 0 else 11 - s % 11 end) <> substr(c, n + 1, 1)::int then return false; end if;
  end loop;
  return true;
end $$;

alter table pacientes drop constraint pacientes_cpf_check;
alter table pacientes add constraint pacientes_cpf_check check (cpf_valido(cpf));

create table pedidos_vinculo (
  usuario_id uuid primary key references auth.users on delete cascade,
  paciente_id uuid not null references pacientes on delete cascade,
  criado_em timestamptz not null default now()
);
alter table pedidos_vinculo enable row level security;
create policy "recepção lê pedidos de vínculo" on pedidos_vinculo for select to authenticated
  using (meu_papel() = 'recepcao');

create function novo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  d jsonb := new.raw_user_meta_data;
  v_paciente uuid;
begin
  -- Só o cadastro pela tela manda CPF; contas da equipe e do seed passam direto.
  if d ->> 'cpf' is null then return new; end if;
  if coalesce(trim(d ->> 'nome'), '') = '' then raise exception 'Nome obrigatório.'; end if;

  insert into perfis (id, nome, papel) values (new.id, trim(d ->> 'nome'), 'paciente');

  select id into v_paciente from pacientes where cpf = d ->> 'cpf';
  if v_paciente is null then
    insert into pacientes (nome, cpf, nascimento, sexo, telefone, email, usuario_id)
    values (trim(d ->> 'nome'), d ->> 'cpf', (d ->> 'nascimento')::date, d ->> 'sexo',
            nullif(trim(d ->> 'telefone'), ''), new.email, new.id);
  else
    insert into pedidos_vinculo (usuario_id, paciente_id) values (new.id, v_paciente);
  end if;
  return new;
end $$;

create trigger novo_usuario after insert on auth.users
for each row execute function novo_usuario();

create function aprovar_vinculo(p_usuario uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_paciente uuid;
begin
  if meu_papel() is distinct from 'recepcao' then
    raise exception 'Apenas a recepção aprova vínculos.' using errcode = '42501';
  end if;
  delete from pedidos_vinculo where usuario_id = p_usuario returning paciente_id into v_paciente;
  if v_paciente is null then
    raise exception 'Pedido de vínculo não encontrado.';
  end if;
  update pacientes set usuario_id = p_usuario where id = v_paciente; -- auditado pelo trigger de pacientes
end $$;

revoke execute on function aprovar_vinculo from public, anon;
grant execute on function aprovar_vinculo to authenticated;
revoke execute on function novo_usuario from public, anon, authenticated;
