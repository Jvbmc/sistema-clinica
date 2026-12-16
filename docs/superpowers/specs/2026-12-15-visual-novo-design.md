# Visual novo (parte 2): telas repensadas, aconchegantes e com movimento

## Por quê
O sistema parecia confuso e frio. O público de uma clínica inclui muitos idosos: precisa de letra grande,
contraste bom, botões grandes, poucas coisas por tela e movimento que explique o que aconteceu.

## Decidido com o dono (no protótipo `.superpowers/brainstorm/.../telas-v5.html`)
- **Caminho 2:** repensar as telas, não só trocar cores.
- **Clima Sálvia e creme:** fundo creme `#f7f3ec`, superfície `#fffdf9`, verde `#3d6b4f` (escuro `#2c5a3d`, claro `#e3eee5`), areia `#efe9de`.
- **Letra:** Atkinson Hyperlegible Next (feita para baixa visão), corpo 19px. Sem serifa.
- **Ícones:** Phosphor. Sem emoji.
- **Sem faixa de "simulação" no topo.** A troca de papel fica num menu no nome do usuário
  ("Ver o sistema como"), junto com "Reduzir movimento" e "Recomeçar do zero".
  O aviso "nada é salvo" vai para a página-tutorial (parte 3).
- **Movimento** (regras de Emil Kowalski, aprovadas na v4):
  - curvas `cubic-bezier(0.23,1,0.32,1)` (entrar/sair) e `cubic-bezier(0.77,0,0.175,1)` (mover na tela); UI até 300ms.
  - troca de tela: entra com 10px de subida + esmaecer, 250ms.
  - menu do topo: cópia "ativa" recortada com `clip-path` (texto e fundo mudam juntos).
  - cartão de destaque não muda de forma: o conteúdo sai para cima e o novo entra de baixo.
  - listas: linhas deslizam até o lugar novo (FLIP); a linha que mudou acende em verde-claro e apaga em 1,6s.
  - aviso (toast) embaixo: entra 400ms, sai 200ms, fica 6s, pausa com mouse/foco, tem **Desfazer** quando faz sentido.
  - menus crescem a partir do gatilho; diálogos de confirmação ficam no centro e começam com o foco em "Voltar".
  - botões afundam `scale(.97)` ao apertar; hover só em aparelhos com mouse.
  - clique duplo durante uma troca é ignorado.
  - **Reduzir movimento** (do aparelho ou do menu): nada se desloca, só esmaece.
- **Telas por papel** (como no protótipo):
  - Recepção: agenda com "Próximo" em destaque (Marcar chegada / Não veio + Desfazer); pacientes com busca grande
    (sem acento); novo agendamento em 3 passos (Paciente → Dia e horário → Confirmar).
  - Enfermagem: lista de quem espera; triagem em 3 passos (Queixa → Sinais vitais → Classificação, com sugestão e escolha final).
  - Médico: fila em cartões ordenada por risco (faixa de cor + nome do risco + ícone); prontuário em duas colunas
    (triagem e histórico | atendimento de hoje com CID em fichas); assinar pede confirmação.
  - Paciente: início com a próxima consulta em destaque (cancelar com confirmação + Desfazer); exames em gráfico de linha com valores escritos; atendimentos.
  - Gestor: números grandes, barras por dia que crescem, risco em barras horizontais; usuários; auditoria.

## Abordagens consideradas
1. Só trocar a aparência — rápido, mas mantém a confusão. Descartada pelo dono.
2. **Repensar as telas** — escolhida.
3. Biblioteca de componentes/animação (Motion, Radix) — descartada: CSS + Web Animations API resolvem tudo
   o que o protótipo mostrou, sem peso no pacote. `<dialog>` nativo dá foco e Esc de graça.

## Restrições
- Tudo continua falando com a imitação do supabase (`src/supabase.ts`); regras e testes da simulação não mudam.
- Funcionalidades atuais continuam: adendo, editar paciente, cancelar consulta, gráficos de exame, auditoria,
  editar registro profissional.
- Fonte e ícones vão no pacote (sem carregar da internet).

## Não-objetivos
- Página-tutorial, prints e vídeo (parte 3). Modo escuro. Celular abaixo de 360px.

## Deixado ao construtor
- Nomes de componentes e arquivos; o texto exato de cada tela segue o protótipo.
