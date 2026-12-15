-- Cadastro do paciente pela tela de login (trigger novo_usuario + aprovar_vinculo).
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

create or replace function pg_temp.como(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

-- CPF novo: conta nasce com ficha própria
insert into auth.users (id, email, raw_user_meta_data) values ('a0000000-0000-0000-0000-000000000001', 'novo@teste.dev',
  '{"nome": "Novo Paciente", "cpf": "11144477735", "nascimento": "1999-05-05", "sexo": "F", "telefone": ""}');
select is((select papel::text from perfis where id = 'a0000000-0000-0000-0000-000000000001'), 'paciente', 'cadastro vira papel paciente');
select is((select count(*) from pacientes where usuario_id = 'a0000000-0000-0000-0000-000000000001'), 1::bigint, 'CPF novo ganha ficha própria');

-- CPF que já existe (Maria, do seed): não vincula sozinho
insert into auth.users (id, email, raw_user_meta_data) values ('a0000000-0000-0000-0000-000000000002', 'impostor@teste.dev',
  '{"nome": "Maria O.", "cpf": "68666868813", "nascimento": "1968-04-12", "sexo": "F"}');
select is((select usuario_id::text from pacientes where cpf = '68666868813'), '00000000-0000-0000-0000-000000000004',
  'CPF existente não troca o dono da ficha');
select is((select count(*) from pedidos_vinculo where usuario_id = 'a0000000-0000-0000-0000-000000000002'), 1::bigint,
  'CPF existente vira pedido de vínculo');

select throws_ok($$ insert into auth.users (id, email, raw_user_meta_data) values ('a0000000-0000-0000-0000-000000000003', 'x@teste.dev',
  '{"nome": "X", "cpf": "11144477736", "nascimento": "2000-01-01", "sexo": "M"}') $$,
  '23514', null, 'CPF com dígito errado é recusado');

-- Outra conta com CPF existente (João), para testar a recusa
insert into auth.users (id, email, raw_user_meta_data) values ('a0000000-0000-0000-0000-000000000004', 'outro@teste.dev',
  '{"nome": "Joao P.", "cpf": "84880480843", "nascimento": "1955-09-30", "sexo": "M"}');

set local role authenticated;

select pg_temp.como('a0000000-0000-0000-0000-000000000002');
select is((select count(*) from pacientes), 0::bigint, 'antes da aprovação, a conta não vê a ficha');

select pg_temp.como('00000000-0000-0000-0000-000000000002');
select throws_ok($$ select aprovar_vinculo('a0000000-0000-0000-0000-000000000002') $$,
  '42501', null, 'só a recepção aprova vínculo');

select pg_temp.como('00000000-0000-0000-0000-000000000001');
select is((select count(*) from pedidos_vinculo), 2::bigint, 'recepção vê os pedidos');
select lives_ok($$ select aprovar_vinculo('a0000000-0000-0000-0000-000000000002') $$, 'recepção aprova o vínculo');

select pg_temp.como('a0000000-0000-0000-0000-000000000002');
select is((select count(*) from pacientes), 1::bigint, 'depois da aprovação, a conta vê a ficha');

select pg_temp.como('00000000-0000-0000-0000-000000000002');
delete from pedidos_vinculo where usuario_id = 'a0000000-0000-0000-0000-000000000004';
select pg_temp.como('00000000-0000-0000-0000-000000000001');
select is((select count(*) from pedidos_vinculo), 1::bigint, 'enfermagem não recusa pedido');
delete from pedidos_vinculo where usuario_id = 'a0000000-0000-0000-0000-000000000004';
select is((select count(*) from pedidos_vinculo), 0::bigint, 'recepção recusa pedido');

select * from finish();
rollback;
