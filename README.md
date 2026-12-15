# Clínica

Sistema para uma clínica pequena: recepção, triagem, prontuário, portal do paciente e gestão. Cada papel vê só o que pode, e as regras ficam no banco (RLS do PostgreSQL), não só na tela.

**Demonstração:** https://jvbmc.github.io/sistema-clinica/ · plano completo em [PLANO.md](PLANO.md)

![Percurso: recepção marca a chegada, enfermagem faz a triagem, médico atende, gestor vê os indicadores](docs/demo.gif)

> Dados fictícios. A classificação de risco é uma sugestão para estudo, não um dispositivo médico.

## O que cada papel faz

| Papel | Telas |
|---|---|
| Recepção | Agenda do dia (chegada, falta, cancelamento), cadastro de pacientes com CPF e CNS validados, novo agendamento sem conflito de horário, confirmação de contas de pacientes |
| Enfermagem | Triagem com sinais vitais e sugestão de risco (vermelho, amarelo, verde, azul) |
| Médico | Fila ordenada por risco, prontuário com linha do tempo e gráficos de exames, atendimento com CID-10 (14 mil códigos do DATASUS), assinatura e adendos |
| Paciente | Minhas consultas (cancela as futuras), meus exames, meus atendimentos. Também é um PWA instalável |
| Gestor | Indicadores (atendimentos por dia, taxa de faltas, espera média, distribuição de risco), usuários e papéis, auditoria de quem abriu cada prontuário |

## Contas de demonstração

Senha de todas: `demo1234`. Também há botões *Entrar como…* na tela de login.

| Papel | E-mail |
|---|---|
| Recepção | recepcao@demo.clinica |
| Enfermagem | enfermagem@demo.clinica |
| Médico | medico@demo.clinica (e medica2@demo.clinica) |
| Paciente | paciente@demo.clinica |
| Gestor | gestor@demo.clinica |

Como as senhas são públicas, essas contas têm travas no banco:

- nenhuma conta de demonstração pode ser alterada ou apagada pela aplicação, e as senhas voltam para `demo1234` a cada 15 minutos (pg_cron);
- o gestor de demonstração vê a equipe e os indicadores, mas não dá papéis nem vê contas novas;
- uma agenda nova para os pacientes fictícios é criada todo dia às 06:00 (horário de Brasília).

**Importante:** é um banco só, compartilhado. Quem entra com uma conta de demonstração da equipe vê os pacientes cadastrados ali, inclusive os criados pela tela *Criar conta*. Por isso o cadastro avisa para não usar dados reais.

## Segurança e auditoria

- **RLS em todas as tabelas.** O menu só esconde telas; quem bloqueia é o banco. Os testes em `supabase/tests/` entram como cada papel e tentam ler e alterar o que não podem.
- **Prontuário auditado.** Abrir um prontuário passa pela função `abrir_prontuario`, que grava quem abriu e quando. Toda escrita nas tabelas clínicas também vai para `auditoria`.
- **Atendimento assinado é imutável.** Correção só por adendo, que aponta para o original. A hora da assinatura vem do servidor.
- **Gestor vê números, não conteúdo clínico.** Indicadores só com agregados; a auditoria mostra nomes porque serve para isso.
- **Ninguém muda o próprio papel.** Um gestor não consegue se rebaixar e ficar sem acesso.
- **Paciente com CPF já cadastrado** não vê a ficha até a recepção confirmar a identidade.
- O service worker guarda só os arquivos do app, nunca respostas do Supabase.

## Arquitetura

- React 19 + TypeScript + Vite, publicado no GitHub Pages (HashRouter, sem servidor próprio)
- Supabase: Postgres 17, Auth, RLS, funções `security definer` para o que precisa de privilégio, pg_cron
- `supabase/migrations/`: esquema, RLS, triggers e funções, uma migração por etapa
- `supabase/seed.sql`: contas de demonstração e dados fictícios

## Rodar

```bash
npm install
cp .env.example .env      # preencha com a URL e a chave anon (publishable) do Supabase
npm run dev
```

## Publicar o banco

```bash
npx supabase login
npx supabase link --project-ref SEU_PROJETO
npx supabase db push --remote --include-seed
npx supabase config push --remote   # autenticação: cadastro aberto, senha mínima de 8
```

O primeiro gestor de verdade é criado no SQL Editor do Supabase, depois de a pessoa criar a conta pela tela *Criar conta → Da equipe da clínica*:

```sql
insert into perfis (id, nome, papel)
select id, 'Nome da Gestora', 'gestor' from auth.users where email = 'gestora@suaclinica.com.br';
```

A partir daí ela libera o restante da equipe pela tela *Usuários*.

## Testes

```bash
npm test          # Vitest: CPF, CNS, horários, risco, fila, menu, indicadores
npm run test:db   # pgTAP: permissões por papel, cadastro, triagem, prontuário, portal, gestor (precisa do Docker e de `npx supabase start`)
```

O CI (GitHub Actions) roda os dois a cada push e publica no GitHub Pages quando passa na `main`.

## Acessibilidade

Rótulos em todos os campos, foco visível, link "Pular para o conteúdo", contraste AA verificado nas cores do tema, gráficos com rótulos, navegação por teclado e tabela equivalente, risco sempre com nome além da cor.
