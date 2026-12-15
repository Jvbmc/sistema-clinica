-- Prontuário: CID-10, assinatura, adendo e conclusão da consulta.
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

create or replace function pg_temp.como(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

select cmp_ok((select count(*) from cid10), '>', 14000::bigint, 'CID-10 completo carregado');

set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-000000000003');

-- Busca no CID-10
select is((select codigo from buscar_cid('cefaleia') limit 1), 'R51', 'busca sem acento acha Cefaléia');
select is((select codigo from buscar_cid('e119') limit 1), 'E11.9', 'busca por código sem ponto');
select is((select codigo from buscar_cid('J02.9') limit 1), 'J02.9', 'busca por código com ponto');
select is((select count(*) from buscar_cid('x')), 0::bigint, 'termo de 1 letra não busca');

-- Rascunho e assinatura (Ana está em atendimento com o Dr. André)
insert into atendimentos (id, agendamento_id, paciente_id, anamnese, cids) values
  ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000003',
   'Febre há 2 dias', '{J02.9}');
select is((select status::text from agendamentos where id = '20000000-0000-0000-0000-000000000002'), 'em_atendimento',
  'rascunho não conclui a consulta');

update atendimentos set conduta = 'Sintomáticos', assinado_em = '2000-01-01'
where id = '30000000-0000-0000-0000-000000000001';
select is((select assinado_em::date from atendimentos where id = '30000000-0000-0000-0000-000000000001'), current_date,
  'hora da assinatura é a do servidor, não a enviada');
select is((select status::text from agendamentos where id = '20000000-0000-0000-0000-000000000002'), 'concluido',
  'assinar conclui a consulta');

-- Adendo
select lives_ok($$ insert into atendimentos (paciente_id, adendo_de, conduta, assinado_em) values
  ('10000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000001', 'Incluir dipirona', now()) $$,
  'médico registra adendo ao próprio atendimento assinado');
select throws_ok($$ insert into atendimentos (paciente_id, adendo_de, conduta) values
  ('10000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000001', 'x') $$,
  '23514', null, 'adendo não aponta para atendimento de outro paciente');

select pg_temp.como('00000000-0000-0000-0000-000000000006');
select throws_ok($$ insert into atendimentos (paciente_id, adendo_de, conduta) values
  ('10000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000001', 'x') $$,
  '23514', null, 'médico não faz adendo no atendimento de outro médico');

select * from finish();
rollback;
