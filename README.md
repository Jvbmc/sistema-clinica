# Clínica

Sistema para uma clínica pequena: recepção, triagem, prontuário, portal do paciente e gestão.

**Experimente:** https://jvbmc.github.io/sistema-clinica/

O site é uma **simulação**: abre direto, sem conta, com pacientes e agenda fictícios. Uma barra no topo troca o papel (Recepção, Enfermagem, Médico, Paciente, Gestor), e "Recomeçar" volta tudo ao início. Os dados ficam só na sua aba: ninguém mais vê, e somem quando ela fecha.

> Dados fictícios. A classificação de risco é uma sugestão para estudo, não um dispositivo médico.

## O que cada papel faz

| Papel | Telas |
|---|---|
| Recepção | Agenda do dia (chegada, falta, cancelamento), cadastro de pacientes com CPF e CNS validados, novo agendamento sem conflito de horário |
| Enfermagem | Triagem com sinais vitais e sugestão de risco (vermelho, amarelo, verde, azul) |
| Médico | Fila ordenada por risco, prontuário com linha do tempo e gráficos de exames, atendimento com CID-10, assinatura e adendos |
| Paciente | Minhas consultas (cancela as futuras), meus exames, meus atendimentos |
| Gestor | Indicadores (atendimentos por dia, faltas, espera média, risco), equipe e papéis, auditoria de quem abriu cada prontuário |

## Como funciona

- **Site** (`src/`): React 19 + TypeScript + Vite, publicado no GitHub Pages. As telas usam a mesma API do Supabase, mas respondida por uma imitação em memória (`src/simulacao/`), com as mesmas regras de negócio: horário sem conflito, triagem que manda o paciente para a fila, assinatura que trava o atendimento, adendo, auditoria.
- **Backend de referência** (`supabase/`): o mesmo sistema em Postgres/Supabase, com RLS por papel, auditoria de toda leitura de prontuário, atendimento assinado imutável e assinatura com hora do servidor. Não é usado pelo site; serve para mostrar como o sistema roda de verdade, e os testes dele rodam no CI.

## Rodar

```bash
npm install
npm run dev
```

## Testes

```bash
npm test          # Vitest: validações, agenda, risco e a simulação (consultas, regras, funções)
npm run test:db   # pgTAP no backend: permissões por papel, cadastro, triagem, prontuário, portal, gestor (precisa do Docker e de `npx supabase start`)
```

O CI (GitHub Actions) roda os dois a cada push e publica no GitHub Pages quando passa na `main`.
