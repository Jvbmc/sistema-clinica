# Sistema de Clínica: plano da primeira versão

Um sistema para uma clínica pequena funcionar de ponta a ponta: a recepção agenda, a enfermagem faz a triagem, o médico atende e registra no prontuário, e o paciente acompanha tudo pelo portal. Cada pessoa vê só o que o seu papel permite, e todo acesso ao prontuário fica registrado.

**Objetivo:** mostrar, num projeto só, domínio de produto de saúde (fluxo real de clínica, CID-10, LGPD) e de engenharia completa (banco, segurança, testes, publicação). Serve de portfólio para vagas em healthtech e de base para vender a clínicas como freela.

> Dados fictícios. A classificação de risco é uma sugestão para estudo, não um dispositivo médico.

## Stack

| Parte | Escolha | Por quê |
|---|---|---|
| Interface | React + TypeScript + Vite | Você já usa no seu site; um código só para todos os papéis |
| Banco e login | Supabase (PostgreSQL + Auth) | Você já usa no Exame em Dia; as permissões ficam no banco (RLS), não só na tela |
| Testes | Vitest (telas e regras) + testes SQL das permissões | A parte mais importante é provar que um papel não vê o que não deve |
| Publicação | GitHub Actions + GitHub Pages | Igual aos seus outros projetos |

Celular: a interface é responsiva e o portal do paciente funciona como app instalável (PWA). App nativo em Flutter fica para depois.

## Papéis

| Papel | Pode | Não pode |
|---|---|---|
| **Recepção** | Cadastrar pacientes, agendar, marcar chegada, falta e cancelamento | Ver triagem ou prontuário |
| **Enfermagem** | Ver a fila de chegados, registrar triagem | Editar prontuário |
| **Médico** | Ver a fila por risco, abrir prontuário, registrar e assinar atendimento | Alterar atendimento já assinado |
| **Paciente** | Ver as próprias consultas e exames, cancelar consulta, ver resumo de atendimentos assinados | Ver qualquer dado de outro paciente |
| **Gestor** | Gerenciar usuários e papéis, ver indicadores e auditoria | Ler o conteúdo dos prontuários |

## Banco de dados

```text
perfis         id (= usuário do Auth), nome, papel, registro_profissional
pacientes      id, nome, cpf (único), cns, nascimento, sexo, telefone, email, usuario_id (portal)
agendamentos   id, paciente_id, profissional_id, inicio, fim,
               status: agendado | chegou | em_triagem | aguardando | em_atendimento | concluido | faltou | cancelado
triagens       id, agendamento_id, pressao (sist/diast), freq_cardiaca, freq_respiratoria,
               temperatura, saturacao, peso, altura, queixa, risco, feita_por, criada_em
atendimentos   id, agendamento_id, paciente_id, medico_id, anamnese, exame_fisico,
               conduta, cids[], criado_em, assinado_em
exames         id, paciente_id, nome, valor, unidade, referencia, data
cid10          codigo, descricao   (tabela oficial do DATASUS, carregada uma vez)
auditoria      id, usuario_id, acao, tabela, registro_id, quando
```

Regras que ficam **no banco**, não na tela:

- **RLS em todas as tabelas**, com uma política por papel conforme a tabela acima.
- **Atendimento assinado não muda**: um trigger bloqueia edição quando `assinado_em` está preenchido. Correção vira um adendo, como em prontuário de verdade.
- **Auditoria**: triggers registram toda escrita. A leitura do prontuário passa por uma função (`abrir_prontuario`) que registra quem abriu, quando e de qual paciente. Esse é o ponto LGPD.
- **Agenda sem conflito**: uma restrição impede dois horários sobrepostos para o mesmo profissional.

## Telas

1. **Entrar**: e-mail e senha, mais os botões *Entrar como recepção / enfermagem / médico / paciente / gestor* com contas de demonstração. Assim quem avalia o projeto testa tudo em 1 minuto.
2. **Recepção**
   - Agenda do dia por profissional, com status colorido e ações rápidas (chegou, faltou, cancelar)
   - Pacientes: busca por nome ou CPF, cadastro com validação de CPF e CNS
   - Novo agendamento: escolhe paciente, profissional e horário livre
3. **Triagem**: fila de quem chegou → formulário de sinais vitais → risco sugerido na hora (vermelho, amarelo, verde, azul), que o enfermeiro confirma ou muda.
4. **Médico**
   - Fila ordenada por risco e depois por horário de chegada
   - Prontuário do paciente: linha do tempo com atendimentos, triagens e exames, mais gráfico de evolução dos exames (reaproveita a ideia do Exame em Dia)
   - Novo atendimento: anamnese, exame físico, conduta, busca de CID-10 por código ou nome, e assinar
5. **Portal do paciente**: próximas consultas (com cancelar), exames com gráfico e resumo dos atendimentos assinados.
6. **Gestor**
   - Usuários e papéis
   - Indicadores: atendimentos por dia, taxa de faltas, tempo médio de espera entre chegada e atendimento, distribuição de risco
   - Auditoria: quem acessou qual prontuário e quando

## Etapas

Cada etapa termina publicada e funcionando, com testes.

| # | Etapa | Entrega |
|---|---|---|
| 0 | **Fundação** | Repositório, Vite, projeto Supabase, banco completo com RLS e dados fictícios, login, menu por papel, CI publicando |
| 1 | **Recepção** | Pacientes e agenda funcionando |
| 2 | **Triagem** | Fila, sinais vitais, risco sugerido (função testada) |
| 3 | **Prontuário** | Fila do médico, linha do tempo, atendimento com CID-10, assinatura, auditoria de leitura |
| 4 | **Portal do paciente** | Consultas, cancelamento, exames, PWA |
| 5 | **Gestor e acabamento** | Indicadores, auditoria, contas de demonstração, README com GIF, acessibilidade revisada |

Testes que não podem faltar:

- Cada papel tentando ler e alterar o que não pode, direto no banco (precisa ser bloqueado)
- Atendimento assinado não aceita edição
- A regra de risco da triagem, com casos de borda (saturação baixa, febre alta, pressão muito alta)
- Validação de CPF e CNS
- Agenda recusa horário sobreposto

## Fora da primeira versão

Ficam para depois, de propósito, para a primeira versão sair inteira:

- Várias clínicas no mesmo sistema (necessário para vender como produto)
- Financeiro, estoque e nota fiscal
- Exportação para e-SUS / SISAB
- Lembretes por WhatsApp ou e-mail
- Receita em PDF com assinatura digital
- Telemedicina
- App nativo em Flutter
- API no padrão FHIR (dá para reaproveitar a do Exame em Dia)
- IA (ex.: resumo do histórico do paciente para o médico)
