# Sandbox: simulação no navegador

Data: 2026-12-15 · Parte 1 de 3 (depois vêm o novo visual e o tutorial)
Substitui o design anterior ("clínica particular por visitante"), descartado: o dono não quer os dados gravados.

## Intenção

Quem visita precisa conseguir **experimentar todas as funcionalidades sem criar conta e sem gravar nada**. Os dados são fictícios, vivem só naquela aba e somem ao recomeçar ou fechar. As contas prontas continuam mostrando o sistema real, com o banco e suas permissões.

Público: inclui muitos idosos. A entrada deve ser um clique, sem formulário, e deve ficar sempre claro que é uma simulação.

## Objetivos

- **Entrada:** na tela de login, junto das contas prontas, um cartão "Simulação" ("Teste tudo à vontade; nada é salvo"). Um clique entra, sem e-mail nem senha.
- **Barra no topo:**
  - mostra "Simulação · nada é salvo";
  - tem botões para os 5 papéis (Recepção, Enfermagem, Médico, Paciente, Gestor), com o atual marcado;
  - tem "Recomeçar" (com confirmação) e "Sair da simulação".
  - Trocar de papel muda o menu e leva à primeira tela do papel.
- **Dados ao entrar,** gerados relativos ao dia de hoje:
  - cerca de 8 pacientes;
  - a agenda de hoje em vários estados (agendado, chegou, aguardando com triagem);
  - exames com histórico, para os gráficos;
  - alguns atendimentos assinados no passado;
  - uma consulta futura da paciente do papel Paciente.
  - Na simulação, o médico é sempre o mesmo profissional fictício. A "você médico" atende a fila de hoje.
- **Fluxo completo** com as telas atuais, sem mudar como cada tela funciona:
  - cadastrar paciente e agendar;
  - marcar chegada, falta e cancelamento;
  - fazer a triagem;
  - chamar o paciente, atender com CID, assinar e escrever adendo;
  - no papel Paciente, ver e cancelar consulta futura, exames e atendimentos;
  - no papel Gestor, ver indicadores, usuários e auditoria (que registra as aberturas de prontuário feitas na simulação).
- **Regras de negócio que as telas mostram,** imitadas na simulação:
  - CPF e CNS válidos;
  - horário sem conflito;
  - a triagem leva a consulta para "aguardando";
  - assinar conclui a consulta;
  - atendimento assinado não muda, só ganha adendo;
  - o paciente só cancela consulta futura e ainda "agendada".
- **Onde os dados vivem:** no `sessionStorage` da aba. Recarregar a página mantém a simulação; fechar a aba ou "Recomeçar" apaga tudo.
- **Criar conta sai da tela:**
  - remove `Cadastro.tsx` e o link no login;
  - remove a lista de pedidos de vínculo (tela Pacientes) e o aviso "aguardando vínculo" (App);
  - desliga o cadastro aberto no Supabase (`enable_signup = false`, por `config push`), para ninguém criar conta pela API.

## Fora do escopo

- Gravar algo da simulação no banco, ou entre abas e dispositivos.
- Imitar as permissões do banco (RLS). Na simulação, o menu do papel já limita as telas; quem quiser ver as permissões reais usa as contas prontas.
- Mudanças no banco: nenhuma migração. As funções e tabelas de vínculo ficam lá, sem uso.
- Novo visual e tutorial (partes 2 e 3).

## Anti-objetivos

- Algum dado da simulação chegar ao Supabase.
- O visitante achar que está mexendo em dados reais: a barra de simulação fica sempre visível.
- Quem não usa a simulação baixar o código dela.
- Telas com dois caminhos de código (um para o real, outro para a simulação).

## Abordagens consideradas

| | Como | Ficou? |
|---|---|---|
| **A. Imitação do cliente Supabase no navegador** | Na simulação, `supabase` passa a ser um objeto que responde às mesmas chamadas (`from().select()…`, `rpc`, `auth`) com dados em memória | **Escolhida**: as telas não mudam, nada vai ao servidor, é instantânea |
| B. Banco real, conta anônima temporária | Dados no Supabase, isolados por visitante e apagados ao sair | Descartada: exige isolar o banco inteiro para dados que serão jogados fora |
| C. Postgres no navegador (PGlite) com as migrações reais | O banco de verdade rodando na aba | Descartada: ~3 MB a mais e ainda precisaria traduzir as chamadas do Supabase para SQL |

Decidido com o dono: A; "Criar conta" sai; a simulação entra como uma das opções de demonstração.

## O design

- **Troca do cliente.** `src/supabase.ts` exporta `supabase`, que hoje é sempre o cliente real.
  - Passa a exportar o real ou a imitação, conforme a simulação esteja ativa: marca no `sessionStorage`, decidida no carregamento.
  - Entrar e sair da simulação grava ou limpa a marca e recarrega a página. Assim, nenhuma tela guarda referência ao cliente antigo.
  - A imitação é carregada com `import()` dinâmico, num pedaço separado do bundle.
- **Imitação**, em `src/simulacao/`:
  - **Banco em memória:** tabelas como listas, salvas no `sessionStorage` a cada escrita.
  - **Consultas:** cobre o que as telas usam hoje:
    - `select` com colunas e um nível de relação (`pacientes(nome)`, `perfis(nome)`, `triagens(risco, queixa)`);
    - `eq`, `neq`, `in`, `gte`, `lt`, `ilike`, `order`, `limit`, `single` e `maybeSingle`;
    - `insert`, `update` e `delete`, com `.select()` depois.
    - Retorna `{ data, error }` no mesmo formato, com `error.code` igual ao do Postgres (`23505`, `23P01`, `42501`, `23514`), para que `mensagemDeErro` funcione.
    - Filtro ou relação não suportado gera erro explícito no console, nunca resultado silencioso errado.
  - **Funções:** `abrir_prontuario`, `cancelar_consulta`, `indicadores`, `auditoria_prontuarios`, `buscar_cid` e `contas_sem_papel` (lista vazia).
  - **CID-10:** uma lista curta (cerca de 60 códigos comuns em consultório). *Decisão de quem escreveu:* os 14 mil códigos pesam demais; a lista curta cobre os exemplos.
  - **Auth:**
    - `getSession` devolve uma sessão falsa do papel atual;
    - `onAuthStateChange` funciona;
    - `signOut` sai da simulação.
    - O papel é o `id` do usuário falso: um usuário fixo por papel, como as contas demo.
- **Barra:** `src/simulacao/BarraSimulacao.tsx`, mostrada pelo App quando a simulação está ativa.
- **Testes:**
  - Vitest para a imitação de consultas (filtros, relação, ordenação, códigos de erro);
  - Vitest para as regras de negócio (conflito de horário, triagem, assinatura, imutabilidade, cancelamento);
  - Vitest para o gerador (datas relativas a hoje, CPFs válidos).
  - No navegador: o fluxo completo nos 5 papéis, Recomeçar, recarregar a página mantendo os dados e fechar a aba apagando.
  - Na aba Rede, nenhuma requisição ao Supabase durante a simulação.
- **README:** a simulação entra nas contas de demonstração. O parágrafo do "banco compartilhado" muda, porque sem cadastro aberto ninguém de fora cria pacientes.

## A cargo de quem constrói

- A forma interna da imitação de consultas, sem cobrir mais do que as telas usam.
- Os nomes e valores dos dados fictícios, reaproveitando o seed.
- Os textos exatos da barra e do cartão, curtos e sem termos técnicos.

## Revisão (mesmo dia): a simulação é a única entrada

Decidido com o dono depois de ver a primeira versão:

- **Sem login, sem cadastro, sem contas de demonstração no site.** O site abre direto na simulação, na Recepção. Por enquanto a abertura é direta; a página inicial com tutorial vem na parte 3 e terá prints das telas e uma apresentação do backend.
- **O backend fica no repositório, sem uso pelo site.** Migrações, seed, pgTAP e CI continuam como referência técnica de como o sistema funciona de verdade (RLS, auditoria, assinatura).
- **Consequências no site:**
  - `src/supabase.ts` exporta sempre a imitação. Sem `import()` dinâmico nem marca `simulacao` no `sessionStorage`; continuam só o banco e o papel.
  - A biblioteca `@supabase/supabase-js` sai das dependências do site, e o tipo `Session` passa a ser local.
  - O CLI do Supabase continua como devDependency para os testes do banco.
  - O build não precisa mais de `VITE_SUPABASE_*`; o CI deixa de passá-las.
  - Saem: `Login.tsx`, `SENHA_DEMO`, `emailDemo`, a tela "conta sem papel", o botão "Sair" do cabeçalho, "Sair da simulação" da barra, a seção "Contas aguardando papel" e o aviso de "conta de demonstração" na tela Usuários.
  - Fica: a barra com os 5 papéis e "Recomeçar".
- **README:** curto por ora. Diz que o site é uma simulação, que nada é salvo, e que o backend está em `supabase/` com seus testes. A reescrita completa vem com a parte 3.
- **Fora do repositório (pedir aprovação):** publicar, e pausar o projeto `sistema-clinica` no Supabase, que fica sem uso pelo site.
