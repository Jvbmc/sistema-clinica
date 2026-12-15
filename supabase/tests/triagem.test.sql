-- Triagem: quem pode registrar e o efeito na fila.
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

create or replace function pg_temp.como(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;

-- Recepção e médico não registram triagem
select pg_temp.como('00000000-0000-0000-0000-000000000001');
select throws_ok($$ insert into triagens (agendamento_id, queixa, risco, feita_por) values
  ('20000000-0000-0000-0000-000000000005', 'x', 'azul', '00000000-0000-0000-0000-000000000001') $$,
  '42501', null, 'recepção não registra triagem');
select pg_temp.como('00000000-0000-0000-0000-000000000003');
select throws_ok($$ insert into triagens (agendamento_id, queixa, risco, feita_por) values
  ('20000000-0000-0000-0000-000000000005', 'x', 'azul', '00000000-0000-0000-0000-000000000003') $$,
  '42501', null, 'médico não registra triagem');

-- Enfermagem registra (Luiza chegou) e a consulta vai para a fila do médico
select pg_temp.como('00000000-0000-0000-0000-000000000002');
select throws_ok($$ insert into triagens (agendamento_id, queixa, risco, feita_por) values
  ('20000000-0000-0000-0000-000000000005', 'x', 'azul', '00000000-0000-0000-0000-000000000003') $$,
  '42501', null, 'enfermagem não assina triagem em nome de outro');
select lives_ok($$ insert into triagens (agendamento_id, saturacao, temperatura, queixa, risco) values
  ('20000000-0000-0000-0000-000000000005', 97, 37.0, 'Dor de cabeça', 'verde') $$,
  'enfermagem registra triagem');
select is((select status::text from agendamentos where id = '20000000-0000-0000-0000-000000000005'), 'aguardando',
  'triagem registrada põe o paciente na fila do médico');

select * from finish();
rollback;
