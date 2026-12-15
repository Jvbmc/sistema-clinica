-- Gestor: indicadores, auditoria, papéis e a proteção das contas de demonstração.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

create or replace function pg_temp.como(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

-- Gestor de verdade (não demo) e duas contas da equipe ainda sem papel
insert into auth.users (id, email, raw_user_meta_data) values
  ('b0000000-0000-0000-0000-000000000001', 'gestora@clinica.dev', '{"nome": "Gestora Real"}'),
  ('b0000000-0000-0000-0000-000000000002', 'nova@clinica.dev', '{"nome": "Nova Médica", "equipe": true}'),
  ('b0000000-0000-0000-0000-000000000003', 'outro@clinica.dev', '{"nome": "Outro", "equipe": true}');
insert into perfis (id, nome, papel) values ('b0000000-0000-0000-0000-000000000001', 'Gestora Real', 'gestor');

-- Agenda de demonstração: insere o dia uma vez só
select is(agenda_demo(current_date + 30), 8, 'agenda de demonstração cria 8 consultas no dia');
select is(agenda_demo(current_date + 30), 8, 'rodar de novo no mesmo dia não duplica');

set local role authenticated;

-- Quem não é gestor
select pg_temp.como('00000000-0000-0000-0000-000000000001');
select throws_ok($$ select indicadores() $$, '42501', null, 'recepção não vê indicadores');
select throws_ok($$ select * from auditoria_prontuarios() $$, '42501', null, 'recepção não vê auditoria');

-- Gestor de demonstração: vê números, não mexe em papéis nem vê e-mails
select pg_temp.como('00000000-0000-0000-0000-000000000005');
select cmp_ok((indicadores() ->> 'faltas')::bigint, '>=', 1::bigint, 'indicadores contam as faltas');
select lives_ok($$ select * from auditoria_prontuarios() $$, 'gestor vê a auditoria de prontuários');
select throws_ok($$ select * from contas_sem_papel() $$, '42501', null, 'gestor de demonstração não vê e-mails de contas reais');
select throws_ok($$ insert into perfis (id, nome, papel) values ('b0000000-0000-0000-0000-000000000003', 'Outro', 'medico') $$,
  '42501', null, 'gestor de demonstração não dá papel a ninguém');
update perfis set papel = 'recepcao' where id = '00000000-0000-0000-0000-000000000003';
select is((select papel::text from perfis where id = '00000000-0000-0000-0000-000000000003'), 'medico',
  'gestor de demonstração não muda papéis');

-- Gestor real
select pg_temp.como('b0000000-0000-0000-0000-000000000001');
select is((select count(*) from contas_sem_papel()), 2::bigint, 'gestor real vê as contas sem papel');
select lives_ok($$ insert into perfis (id, nome, papel, registro_profissional) values
  ('b0000000-0000-0000-0000-000000000002', 'Nova Médica', 'medico', 'CRM-SP 999999') $$, 'gestor real dá papel');
select is((select count(*) from contas_sem_papel()), 1::bigint, 'conta com papel sai da lista');
select throws_ok($$ update perfis set nome = 'Rita' where id = '00000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'ninguém altera conta de demonstração');
select throws_ok($$ update perfis set papel = 'medico' where id = 'b0000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'gestor não muda o próprio papel');
select throws_ok($$ insert into perfis (id, nome, papel, demo) values ('b0000000-0000-0000-0000-000000000003', 'Outro', 'gestor', true) $$,
  '42501', null, 'ninguém cria conta de demonstração pela API');

-- A conta nova da equipe, com papel, já trabalha
select pg_temp.como('b0000000-0000-0000-0000-000000000002');
select isnt((select count(*) from pacientes), 0::bigint, 'médica liberada pelo gestor vê pacientes');

select * from finish();
rollback;
