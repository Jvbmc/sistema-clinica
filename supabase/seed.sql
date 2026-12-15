-- Dados fictícios para demonstração. Senha de todas as contas: demo1234

-- Contas de demonstração (uma por papel, mais um segundo médico) -------------
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token
)
select '00000000-0000-0000-0000-000000000000', id::uuid, 'authenticated', 'authenticated', email,
       extensions.crypt('demo1234', extensions.gen_salt('bf')), now(),
       '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
from (values
  ('00000000-0000-0000-0000-000000000001', 'recepcao@demo.clinica'),
  ('00000000-0000-0000-0000-000000000002', 'enfermagem@demo.clinica'),
  ('00000000-0000-0000-0000-000000000003', 'medico@demo.clinica'),
  ('00000000-0000-0000-0000-000000000004', 'paciente@demo.clinica'),
  ('00000000-0000-0000-0000-000000000005', 'gestor@demo.clinica'),
  ('00000000-0000-0000-0000-000000000006', 'medica2@demo.clinica')
) as u(id, email);

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), id, id::text, jsonb_build_object('sub', id::text, 'email', email), 'email', now(), now(), now()
from auth.users where email like '%@demo.clinica';

insert into perfis (id, nome, papel, registro_profissional) values
  ('00000000-0000-0000-0000-000000000001', 'Rita Souza', 'recepcao', null),
  ('00000000-0000-0000-0000-000000000002', 'Enf. Paulo Lima', 'enfermagem', 'COREN-SP 123456'),
  ('00000000-0000-0000-0000-000000000003', 'Dr. André Costa', 'medico', 'CRM-SP 654321'),
  ('00000000-0000-0000-0000-000000000004', 'Maria Oliveira', 'paciente', null),
  ('00000000-0000-0000-0000-000000000005', 'Carla Mendes', 'gestor', null),
  ('00000000-0000-0000-0000-000000000006', 'Dra. Beatriz Rocha', 'medico', 'CRM-SP 112233');

-- Pacientes --------------------------------------------------------------
insert into pacientes (id, nome, cpf, nascimento, sexo, telefone, email, usuario_id) values
  ('10000000-0000-0000-0000-000000000001', 'Maria Oliveira',   '68666868813', '1968-04-12', 'F', '(11) 90000-0001', 'paciente@demo.clinica', '00000000-0000-0000-0000-000000000004'),
  ('10000000-0000-0000-0000-000000000002', 'João Pereira',     '84880480843', '1955-09-30', 'M', '(11) 90000-0002', null, null),
  ('10000000-0000-0000-0000-000000000003', 'Ana Santos',       '80602886449', '1990-01-22', 'F', '(11) 90000-0003', null, null),
  ('10000000-0000-0000-0000-000000000004', 'Carlos Ferreira',  '88860086868', '1982-07-08', 'M', '(11) 90000-0004', null, null),
  ('10000000-0000-0000-0000-000000000005', 'Luiza Almeida',    '04644446084', '2001-11-15', 'F', '(11) 90000-0005', null, null),
  ('10000000-0000-0000-0000-000000000006', 'Pedro Gomes',      '48022682896', '1975-03-03', 'M', '(11) 90000-0006', null, null),
  ('10000000-0000-0000-0000-000000000007', 'Fernanda Ribeiro', '60602842808', '1988-12-01', 'F', '(11) 90000-0007', null, null),
  ('10000000-0000-0000-0000-000000000008', 'Roberto Dias',     '04886080405', '1949-06-25', 'M', '(11) 90000-0008', null, null);

-- Agenda de hoje, com o fluxo em vários pontos --------------------------------
-- hora local da clínica → timestamptz
create function pg_temp.h(dias int, hora text) returns timestamptz language sql as $$
  select ((current_date + dias) + hora::time) at time zone 'America/Sao_Paulo'
$$;

insert into agendamentos (id, paciente_id, profissional_id, inicio, fim, status, chegada_em) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000003', pg_temp.h(0, '08:00'), pg_temp.h(0, '08:30'), 'concluido',      pg_temp.h(0, '07:50')),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000003', pg_temp.h(0, '08:30'), pg_temp.h(0, '09:00'), 'em_atendimento', pg_temp.h(0, '08:20')),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000003', pg_temp.h(0, '09:00'), pg_temp.h(0, '09:30'), 'aguardando',     pg_temp.h(0, '08:45')),
  ('20000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000008', '00000000-0000-0000-0000-000000000003', pg_temp.h(0, '09:30'), pg_temp.h(0, '10:00'), 'aguardando',     pg_temp.h(0, '08:55')),
  ('20000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000003', pg_temp.h(0, '10:00'), pg_temp.h(0, '10:30'), 'chegou',         pg_temp.h(0, '09:10')),
  ('20000000-0000-0000-0000-000000000006', '10000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000003', pg_temp.h(0, '10:30'), pg_temp.h(0, '11:00'), 'agendado',       null),
  ('20000000-0000-0000-0000-000000000007', '10000000-0000-0000-0000-000000000007', '00000000-0000-0000-0000-000000000006', pg_temp.h(0, '08:00'), pg_temp.h(0, '08:30'), 'faltou',         null),
  ('20000000-0000-0000-0000-000000000008', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000006', pg_temp.h(0, '09:00'), pg_temp.h(0, '09:30'), 'agendado',       null),
  -- histórico e futuro da paciente do portal
  ('20000000-0000-0000-0000-000000000009', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000003', pg_temp.h(-60, '14:00'), pg_temp.h(-60, '14:30'), 'concluido', pg_temp.h(-60, '13:50')),
  ('20000000-0000-0000-0000-000000000010', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000003', pg_temp.h(14, '15:00'),  pg_temp.h(14, '15:30'),  'agendado',  null);

insert into triagens (agendamento_id, pressao_sistolica, pressao_diastolica, freq_cardiaca, freq_respiratoria, temperatura, saturacao, peso, altura, queixa, risco, feita_por, criada_em) values
  ('20000000-0000-0000-0000-000000000001', 150, 95, 88, 18, 36.6, 97, 82.0, 1.72, 'Controle de pressão', 'verde', '00000000-0000-0000-0000-000000000002', pg_temp.h(0, '07:55')),
  ('20000000-0000-0000-0000-000000000002', 120, 80, 76, 16, 38.4, 98, 60.5, 1.65, 'Febre e dor de garganta há 2 dias', 'amarelo', '00000000-0000-0000-0000-000000000002', pg_temp.h(0, '08:25')),
  ('20000000-0000-0000-0000-000000000003', 130, 85, 80, 16, 36.8, 98, 90.0, 1.80, 'Dor lombar', 'verde', '00000000-0000-0000-0000-000000000002', pg_temp.h(0, '08:50')),
  ('20000000-0000-0000-0000-000000000004', 185, 115, 102, 22, 36.9, 93, 75.0, 1.68, 'Dor de cabeça forte e tontura', 'vermelho', '00000000-0000-0000-0000-000000000002', pg_temp.h(0, '09:00')),
  ('20000000-0000-0000-0000-000000000009', 135, 85, 78, 16, 36.5, 98, 71.0, 1.60, 'Retorno com exames', 'azul', '00000000-0000-0000-0000-000000000002', pg_temp.h(-60, '13:55'));

insert into atendimentos (agendamento_id, paciente_id, medico_id, anamnese, exame_fisico, conduta, cids, criado_em, assinado_em) values
  ('20000000-0000-0000-0000-000000000009', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000003',
   'Retorno. Refere sede e cansaço. Em uso de metformina 850 mg 2x/dia.', 'Bom estado geral. PA 135/85. Sem edemas.',
   'Manter metformina. Orientação alimentar. Repetir glicada em 3 meses.', '{E11.9}', pg_temp.h(-60, '14:10'), pg_temp.h(-60, '14:28')),
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000003',
   'Hipertenso em acompanhamento, sem queixas novas.', 'PA 150/95. Ausculta normal.',
   'Ajuste de losartana para 50 mg 2x/dia. Retorno em 30 dias.', '{I10}', pg_temp.h(0, '08:05'), pg_temp.h(0, '08:28'));

insert into exames (paciente_id, nome, valor, unidade, referencia, data) values
  ('10000000-0000-0000-0000-000000000001', 'Hemoglobina glicada', 8.1, '%', '< 5,7', current_date - 270),
  ('10000000-0000-0000-0000-000000000001', 'Hemoglobina glicada', 7.6, '%', '< 5,7', current_date - 180),
  ('10000000-0000-0000-0000-000000000001', 'Hemoglobina glicada', 7.0, '%', '< 5,7', current_date - 65),
  ('10000000-0000-0000-0000-000000000001', 'Glicemia de jejum', 162, 'mg/dL', '70 a 99', current_date - 270),
  ('10000000-0000-0000-0000-000000000001', 'Glicemia de jejum', 141, 'mg/dL', '70 a 99', current_date - 180),
  ('10000000-0000-0000-0000-000000000001', 'Glicemia de jejum', 128, 'mg/dL', '70 a 99', current_date - 65),
  ('10000000-0000-0000-0000-000000000002', 'Creatinina', 1.1, 'mg/dL', '0,7 a 1,3', current_date - 40);

-- Amostra do CID-10; a tabela completa do DATASUS entra na etapa 3.
insert into cid10 (codigo, descricao) values
  ('E11.9', 'Diabetes mellitus não-insulino-dependente - sem complicações'),
  ('I10',   'Hipertensão essencial (primária)'),
  ('J02.9', 'Faringite aguda não especificada'),
  ('J06.9', 'Infecção aguda das vias aéreas superiores não especificada'),
  ('M54.5', 'Dor lombar baixa'),
  ('R51',   'Cefaléia'),
  ('Z00.0', 'Exame médico geral');
