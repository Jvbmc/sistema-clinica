# Sandbox: uma clínica particular por visitante

Data: 2026-12-15 · Parte 1 de 3 (depois vêm o novo visual e o tutorial)

## Intenção

O sistema fica como demonstração pública (não haverá banco separado para uma clínica real). Quem visita deve poder **criar a própria conta, escolher "paciente" ou "equipe" e inventar dados** para ver a interface funcionando, sem atrapalhar outros visitantes e sem ver os dados deles. As contas prontas (`*@demo.clinica`) continuam existindo para quem só quer olhar.

Público: além de quem avalia o sistema, o público de uma clínica inclui muitos idosos. O sandbox precisa ser simples: poucos campos, um botão para gerar dados, nada técnico na tela.

## Objetivos

- "Criar conta" passa a criar sempre um **sandbox**: nome, e-mail, senha e o tipo (Paciente / Equipe). Sem CPF, sem nascimento: o que for obrigatório no banco é inventado pelo sistema.
- Cada sandbox é uma **clínica particular**: o visitante só vê os dados da própria clínica; ninguém mais vê os dele.
- **Equipe**: uma barra no topo troca o papel na hora entre Recepção, Enfermagem, Médico e Gestor, sem sair e entrar. O papel inicial é Recepção.
- **Paciente**: fica só como paciente (mostra o lado de quem é atendido).
- **Gerar dados de exemplo**: um botão que preenche a clínica.
  - Equipe: ~8 pacientes, a agenda de hoje em vários estados (agendado, chegou, aguardando com triagem), alguns exames e atendimentos assinados no passado; as consultas de hoje ficam com o próprio visitante como médico, para que a fila dele tenha gente ao virar "Médico".
  - Paciente: consultas passadas e uma futura, exames com histórico (para os gráficos) e atendimentos assinados.
- **Recomeçar**: apaga todos os dados da clínica particular e deixa a conta como recém-criada (o visitante pode gerar de novo).
- Sandboxes **abandonados somem sozinhos**: conta sem login há mais de 7 dias é apagada com tudo o que criou (pg_cron diário).
- As permissões por papel continuam valendo dentro de cada clínica (a recepção do sandbox não lê prontuário, etc.); o isolamento entre clínicas também é regra do banco, não da tela.

## Fora do escopo (não-objetivos)

- Banco separado ou clínica de verdade em produção.
- Convidar outra pessoa para o próprio sandbox, ou várias contas na mesma clínica particular.
- Paciente do sandbox trocar para papéis da equipe.
- Confirmação de e-mail (segue desligada).
- Novo visual e tutorial (partes 2 e 3; aqui só o mínimo de tela, no estilo atual).

## Anti-objetivos (falharia mesmo funcionando)

- Um visitante ver ou alterar qualquer dado de outro sandbox ou da clínica pública.
- Um visitante conseguir, de dentro do sandbox, virar gestor da clínica pública ou mexer nas contas de demonstração.
- O cadastro ficar mais difícil do que hoje (mais campos, termos técnicos).
- Dados de sandbox se acumulando para sempre.

## Restrições

- Supabase gratuito, um projeto só (`sistema-clinica`), sem vaga para outro.
- PostgREST expõe só o schema `public`: nada de schema por visitante.
- Os testes pgTAP existentes (78) continuam passando, adaptados onde a regra mudou.
- Toda mudança remota (migração, push) só com aprovação explícita do dono, como nas etapas anteriores.

## Abordagens consideradas

| | Como | Ficou? |
|---|---|---|
| **A. Marca de clínica em cada registro** | Tabela `clinicas`; cada tabela de dados ganha `clinica_id`; RLS passa a exigir `clinica_id = minha_clinica()` além do papel | **Escolhida**: é o sistema real de ponta a ponta, permissões preservadas, e serve de base para várias clínicas no futuro. Custo: toca todas as tabelas, políticas, funções e testes |
| B. Banco/schema por visitante | Um banco ou schema para cada sandbox | Descartada: sem vaga no Supabase gratuito e PostgREST não serve schemas dinâmicos |
| C. Sandbox simulado no navegador | Dados falsos sem Supabase | Descartada: deixa de mostrar o sistema real (RLS, auditoria, assinatura) |

Decidido com o dono:
- Abordagem A.
- "Criar conta" sempre cria sandbox; o fluxo antigo sai da tela: vínculo de CPF já cadastrado (`pedidos_vinculo`, `aprovar_vinculo`, lista na tela Pacientes) e conta de equipe esperando o gestor (`contas_sem_papel`, seção da tela Usuários).
- Equipe troca de papel pela barra; paciente fica paciente.
- O gestor real já criado (`emaillegal@gmail.com`) continua na clínica pública.

## O design

### Banco

- `clinicas (id uuid pk, nome text, sandbox boolean, dono uuid references auth.users on delete cascade, tipo text check in ('paciente','equipe') null, criada_em)`.
  - Clínica pública: uma linha fixa, id conhecido, `sandbox = false`, `dono = null`. Todos os dados atuais (seed, contas demo, gestor real) migram para ela.
  - Apagar o dono apaga a clínica (`on delete cascade`), e apagar a clínica apaga tudo que é dela.
- `clinica_id uuid not null references clinicas on delete cascade` em: `perfis`, `pacientes`, `agendamentos`, `triagens`, `atendimentos`, `exames`, `auditoria`. Default: `minha_clinica()`, para que os inserts do app não precisem enviar o campo.
  - `cid10` continua global.
- `minha_clinica()`: `security definer`, lê `perfis.clinica_id` de `auth.uid()`.
- Unicidade passa a ser por clínica: `unique (clinica_id, cpf)`, `unique (clinica_id, cns)`. O conflito de agenda já é por profissional, e profissional pertence a uma clínica, então fica como está.
- **Todas** as políticas de RLS ganham `clinica_id = minha_clinica()`. Inclui `"todos leem perfis"`, que hoje é `using (true)` e expõe nomes de todos.
- Funções `security definer` que leem tabelas passam a filtrar pela clínica de quem chama: `abrir_prontuario`, `cancelar_consulta`, `indicadores`, `auditoria_prontuarios`, `buscar_cid` (não precisa) e `meu_paciente_id` (já é por usuário).
- Triggers que inserem em outras tabelas (`audita`, `triagem_concluida`, `atendimento_assinado`) gravam o `clinica_id` da linha de origem, não `minha_clinica()`: cron e seed rodam sem usuário.
- Integridade entre clínicas: um agendamento não pode apontar para paciente ou profissional de outra clínica, e o mesmo vale para triagem, atendimento e exame. Garantir por trigger ou FK composta; fica a cargo de quem constrói, mas tem teste.
- Cadastro: o trigger `novo_usuario` passa a criar o sandbox quando o metadata tem `sandbox: true` e `tipo`:
  - cria a `clinicas` com `dono` = usuário;
  - cria o perfil: papel `recepcao` para equipe, `paciente` para paciente;
  - para paciente, cria também a ficha em `pacientes`, com CPF válido gerado e nascimento e sexo genéricos que o visitante pode editar depois, se houver tela para isso (não é objetivo).
  - Metadata sem `sandbox` (só o seed e as contas criadas à mão) não cria nada, como hoje.
- `trocar_papel(p papel)`: só se a clínica de quem chama for sandbox do tipo `equipe` e o papel pedido for da equipe. Contorna a regra "ninguém muda o próprio papel", que continua valendo fora do sandbox.
- `gerar_dados_exemplo()`: só no próprio sandbox. Insere o descrito nos objetivos e devolve um resumo.
  - **Limite**: não gera se a clínica já tiver mais de 100 pacientes, para evitar abuso.
  - O médico das consultas de hoje (equipe) é o visitante.
  - O histórico do paciente precisa de um médico: o sandbox ganha **um médico fictício**, um usuário em `auth.users` sem senha utilizável e com e-mail em domínio `.invalid`, mais o perfil `medico` na clínica. Ele não faz login, aparece como "Dra. Exemplo" e é apagado com a clínica. Por isso, quando o dono é apagado, o médico fictício tem de ir junto: apagar a clínica remove os usuários fictícios dela.
- `recomecar_sandbox()`: apaga os dados da própria clínica (pacientes, agenda, triagens, atendimentos, exames, auditoria e médico fictício) e mantém conta e perfil. Para paciente, recria a ficha. Precisa passar por cima da imutabilidade do atendimento assinado só nesse caminho (a trava já ignora quando não há `auth.uid()`; aqui há, então a função liga uma marca de sessão que a trava respeita, ou equivalente).
- Limpeza diária (pg_cron): apaga de `auth.users` os donos de sandbox **sem atividade há mais de 7 dias**; o cascade leva a clínica e tudo junto, inclusive o médico fictício. *Decisão de quem escreveu:* atividade = o mais recente entre `last_sign_in_at` e a última linha de `auditoria` da clínica, porque quem fica logado por dias renova a sessão sem atualizar `last_sign_in_at` e seria apagado no meio do uso.
- Proteções da demo continuam: contas `@demo.clinica` intocáveis, senhas restauradas, agenda diária da clínica pública. `agenda_demo` passa a filtrar pela clínica pública.
- Sai: `pedidos_vinculo`, `aprovar_vinculo`, `contas_sem_papel` e o ramo de CPF do `novo_usuario`.

### Tela (estilo atual; o visual novo vem na parte 2)

- **Criar conta**:
  - dois cartões grandes, "Sou paciente" e "Sou da equipe", com uma frase cada sobre o que a pessoa vai ver;
  - depois os campos nome, e-mail e senha;
  - o aviso de dados fictícios continua.
- **Barra do sandbox**, no topo, só em contas sandbox:
  - "Sua clínica de teste" e, para equipe, botões de papel com o atual marcado;
  - à direita, "Gerar dados de exemplo" e "Recomeçar", este com confirmação.
  - Trocar de papel atualiza o menu e leva à primeira tela do papel novo.
- **Clínica vazia**: cada tela sem dados mostra uma frase e o botão "Gerar dados de exemplo", em vez de só "Nenhum…".
- **Médicos**: em sandbox de equipe, o próprio visitante aparece na lista de profissionais da Agenda e do Novo agendamento como "Você (médico)", qualquer que seja o papel atual. Assim a recepção agenda com ele, e ao virar Médico a fila tem as consultas.
- Removidos:
  - lista de pedidos de vínculo na tela Pacientes;
  - seção "Contas aguardando papel" na tela Usuários;
  - aviso "aguardando vínculo" no App;
  - opção "Da equipe da clínica" com espera pelo gestor.
- Tela Usuários num sandbox mostra só o próprio visitante e o médico fictício, sem edição. A troca é pela barra.

### Testes

- pgTAP, novo arquivo de isolamento:
  - dois sandboxes não se veem em nenhuma tabela nem pelas funções;
  - o sandbox não vê a clínica pública e vice-versa;
  - não dá para inserir agendamento com paciente de outra clínica;
  - `trocar_papel` funciona no sandbox de equipe e falha no de paciente e na clínica pública;
  - o gerador respeita o limite;
  - `recomecar_sandbox` limpa só a própria clínica;
  - a limpeza por idade apaga em cascata, médico fictício incluso.
- Testes atuais adaptados: CPF único por clínica e cadastro novo no lugar do vínculo.
- Vitest para lógica nova pura, se surgir.
- README: trocar o aviso "o banco é compartilhado, as contas de demonstração veem os cadastros" pela explicação do sandbox (cada conta criada é uma clínica particular, apagada após 7 dias sem uso). *Decisão de quem escreveu.*
- No navegador, na produção, depois da aprovação:
  - criar um sandbox de equipe e outro de paciente;
  - gerar dados;
  - fazer o fluxo completo trocando de papel;
  - confirmar que um não vê o outro;
  - recomeçar;
  - apagar as contas de teste.

## A cargo de quem constrói

- Forma exata da integridade entre clínicas (trigger ou FK composta).
- Como `recomecar_sandbox` passa pela trava de atendimento assinado.
- Conteúdo exato dos dados de exemplo (nomes, valores, queixas), reaproveitando o padrão do `agenda_demo` e do seed.
- Nome e id fixo da clínica pública.
- Textos das telas, curtos e sem termos técnicos.
