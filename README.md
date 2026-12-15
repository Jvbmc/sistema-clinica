# Clínica

Sistema para uma clínica pequena: recepção, triagem, prontuário, portal do paciente e gestão. Cada papel vê só o que pode, e as regras ficam no banco (RLS do PostgreSQL), não só na tela. O plano completo está em [PLANO.md](PLANO.md).

> Dados fictícios. A classificação de risco é uma sugestão para estudo, não um dispositivo médico.

## Contas de demonstração

Senha de todas: `demo1234`. Também há botões *Entrar como…* na tela de login.

| Papel | E-mail |
|---|---|
| Recepção | recepcao@demo.clinica |
| Enfermagem | enfermagem@demo.clinica |
| Médico | medico@demo.clinica |
| Paciente | paciente@demo.clinica |
| Gestor | gestor@demo.clinica |

## Rodar

```bash
npm install
cp .env.example .env      # preencha com a URL e a chave anon do Supabase
npm run dev
```

## Banco

- `supabase/migrations/`: esquema, RLS, triggers (auditoria, atendimento assinado imutável) e funções (`abrir_prontuario`, `cancelar_consulta`)
- `supabase/seed.sql`: contas de demonstração e dados fictícios
- `supabase/tests/`: testes de permissão em pgTAP, um papel de cada vez tentando ler e alterar o que não pode

Publicar no projeto Supabase:

```bash
npx supabase login
npx supabase link --project-ref SEU_PROJETO
npx supabase db push --remote --include-seed
```

## Testes

```bash
npm test          # Vitest
npm run test:db   # pgTAP; precisa do Docker e de `npx supabase start`
```

O CI (GitHub Actions) roda os dois a cada push e publica no GitHub Pages quando passa na `main`.
