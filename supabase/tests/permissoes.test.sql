-- Cada papel tenta ler e alterar o que não pode, direto no banco.
-- Usa os dados de supabase/seed.sql.
begin;
create extension if not exists pgtap with schema extensions;
select plan(31);

create or replace function pg_temp.como(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

-- Visitante sem login ------------------------------------------------------
set local role anon;
select is((select count(*) from pacientes), 0::bigint, 'anônimo não vê pacientes');
select is((select count(*) from agendamentos), 0::bigint, 'anônimo não vê agenda');
reset role;

set local role authenticated;

-- Recepção ---------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-000000000001');
select isnt((select count(*) from pacientes), 0::bigint, 'recepção vê pacientes');
select is((select count(*) from triagens), 0::bigint, 'recepção não vê triagens');
select is((select count(*) from atendimentos), 0::bigint, 'recepção não vê atendimentos');
select is((select count(*) from exames), 0::bigint, 'recepção não vê exames');
select throws_ok($$ select abrir_prontuario('10000000-0000-0000-0000-000000000001') $$,
  '42501', null, 'recepção não abre prontuário');
select throws_ok($$ insert into auditoria (acao, tabela) values ('x', 'y') $$,
  '42501', null, 'ninguém escreve na auditoria direto');

-- Agenda sem conflito
select throws_ok($$
  insert into agendamentos (paciente_id, profissional_id, inicio, fim)
  select '10000000-0000-0000-0000-000000000007', profissional_id, inicio + interval '15 minutes', fim + interval '15 minutes'
  from agendamentos where id = '20000000-0000-0000-0000-000000000001' $$,
  '23P01', null, 'agenda recusa horário sobreposto');
select lives_ok($$
  insert into agendamentos (paciente_id, profissional_id, inicio, fim)
  select '10000000-0000-0000-0000-000000000003', profissional_id, inicio, fim
  from agendamentos where id = '20000000-0000-0000-0000-000000000007' $$,
  'horário de quem faltou fica livre');

-- Enfermagem -------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-000000000002');
select isnt((select count(*) from triagens), 0::bigint, 'enfermagem vê triagens');
select is((select count(*) from atendimentos), 0::bigint, 'enfermagem não vê atendimentos');
select throws_ok($$
  insert into atendimentos (paciente_id, medico_id) values
  ('10000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000002') $$,
  '42501', null, 'enfermagem não escreve prontuário');
select throws_ok($$ insert into pacientes (nome, cpf, nascimento, sexo) values ('X', '11144477735', '2000-01-01', 'F') $$,
  '42501', null, 'enfermagem não cadastra paciente');

-- Médico -----------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-000000000003');
select is((select count(*) from exames), 0::bigint, 'médico não lê exames sem abrir o prontuário');
select is(jsonb_array_length(abrir_prontuario('10000000-0000-0000-0000-000000000001') -> 'exames'), 6,
  'médico abre o prontuário');
select throws_ok($$ update atendimentos set conduta = 'outra' where agendamento_id = '20000000-0000-0000-0000-000000000009' $$,
  'P0001', null, 'atendimento assinado não aceita edição');
delete from atendimentos where agendamento_id = '20000000-0000-0000-0000-000000000009';
select is((select count(*) from atendimentos where agendamento_id = '20000000-0000-0000-0000-000000000009'),
  1::bigint, 'atendimento não pode ser apagado');
select is((select count(*) from auditoria), 0::bigint, 'médico não lê auditoria');

select pg_temp.como('00000000-0000-0000-0000-000000000006');
select is((select count(*) from atendimentos), 0::bigint, 'médico não lê direto o atendimento de outro médico');
select throws_ok($$
  insert into atendimentos (paciente_id, medico_id) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000003') $$,
  '42501', null, 'médico não assina em nome de outro');

-- Paciente ---------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-000000000004');
select is((select count(*) from pacientes), 1::bigint, 'paciente vê só o próprio cadastro');
select is((select count(*) from agendamentos), 3::bigint, 'paciente vê só as próprias consultas');
select is((select count(*) from atendimentos), 1::bigint, 'paciente vê só os próprios atendimentos assinados');
select is((select count(*) from exames), 6::bigint, 'paciente vê só os próprios exames');
select is((select count(*) from triagens), 0::bigint, 'paciente não vê triagens');
select throws_ok($$ select cancelar_consulta('20000000-0000-0000-0000-000000000006') $$,
  '42501', null, 'paciente não cancela consulta de outro');
select lives_ok($$ select cancelar_consulta('20000000-0000-0000-0000-000000000010') $$,
  'paciente cancela a própria consulta');

-- Gestor -----------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-000000000005');
select is((select count(*) from atendimentos) + (select count(*) from triagens) + (select count(*) from exames),
  0::bigint, 'gestor não lê conteúdo clínico');
select is((select count(*) from pacientes), 0::bigint, 'gestor não lê cadastro de pacientes');
select is((select count(*) from auditoria where acao = 'abrir_prontuario'
            and usuario_id = '00000000-0000-0000-0000-000000000003'),
  1::bigint, 'abertura do prontuário ficou registrada');

select * from finish();
rollback;
