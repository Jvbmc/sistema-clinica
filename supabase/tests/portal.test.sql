-- Portal do paciente: cancelamento só de consulta futura.
begin;
create extension if not exists pgtap with schema extensions;
select plan(3);

create or replace function pg_temp.como(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

-- Consulta da Maria que já passou mas ficou "agendado" (ninguém marcou falta)
insert into agendamentos (id, paciente_id, profissional_id, inicio, fim) values
  ('20000000-0000-0000-0000-000000000099', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000006',
   now() - interval '3 days', now() - interval '3 days' + interval '30 minutes');

set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-000000000004');

select throws_ok($$ select cancelar_consulta('20000000-0000-0000-0000-000000000099') $$,
  '42501', null, 'paciente não cancela consulta que já passou');
select lives_ok($$ select cancelar_consulta('20000000-0000-0000-0000-000000000010') $$,
  'paciente cancela consulta futura');
select is((select status::text from agendamentos where id = '20000000-0000-0000-0000-000000000010'), 'cancelado',
  'consulta futura fica cancelada');

select * from finish();
rollback;
