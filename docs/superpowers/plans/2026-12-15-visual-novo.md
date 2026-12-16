# Visual novo — plano

> Execução: superpowers:executing-plans (inline). Branch `visual-novo`.

**Goal:** aplicar no app React o visual e as telas do protótipo `telas-v5.html`.
**Architecture:** CSS único com tokens (`src/estilo.css`), pequenos utilitários de movimento em `src/movimento.ts`
(FLIP, troca de conteúdo, reduzir movimento) e componentes de casca (`Casca.tsx`: topo, menu do usuário, aviso, diálogo).
Telas continuam em `src/telas/*`, falando com `supabase` (a imitação).
**Tech:** React 19, Vite 8, Vitest. Novas dependências: `@fontsource/atkinson-hyperlegible-next`, `@phosphor-icons/react`.
**Spec:** docs/superpowers/specs/2026-12-15-visual-novo-design.md

## Global Constraints
- Cores, curvas e tempos exatamente os do spec. UI até 300ms; aviso 6s; destaque 1,6s.
- Nada se desloca com "reduzir movimento" (aparelho ou menu); só esmaece.
- Toda cor de risco vem com nome e ícone.
- `npm test` e `npm run build` verdes ao fim de cada tarefa.

## Review Focus
1. Desfazer depois de clique duplo (o protótipo já teve esse defeito).
2. Foco do teclado: diálogos começam em "Voltar", Esc fecha menu/diálogo, troca de passo não perde o foco.
3. Busca sem acento ("lu" acha "Lúcia").
4. Troca de papel com a tela aberta numa rota que o novo papel não tem.
5. Funções que já existiam e não aparecem no protótipo (adendo, editar paciente, editar registro).

### Task 1: Base visual e casca
Fonte, ícones, tokens, `movimento.ts` (com teste de `semAcento` e do agendador do aviso), `Casca` (topo com abas recortadas,
menu do usuário com papéis/reduzir/recomeçar, aviso com Desfazer, `confirmar()` com `<dialog>`). Remove `BarraSimulacao`.
Preferência "reduzir movimento" guardada em `localStorage`.

### Task 2: Recepção
Agenda (destaque + lista FLIP + Desfazer), Pacientes (busca sem acento, editar/cadastrar mantidos), Agendar em 3 passos.

### Task 3: Enfermagem
Lista de espera e triagem em 3 passos usando `sugerirRisco` existente.

### Task 4: Médico
Fila em cartões por risco; prontuário em duas colunas, CID em fichas, assinar com confirmação, adendo mantido.

### Task 5: Paciente e Gestor
Início com próxima consulta (cancelar + Desfazer), exames em gráfico de linha, atendimentos; indicadores, usuários, auditoria.

### Task 6: Verificação
Navegar todos os papéis no `vite preview`, reduzir movimento, teclado. Revisão final do branch.
