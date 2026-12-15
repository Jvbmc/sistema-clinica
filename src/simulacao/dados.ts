import { hojeLocal } from '../agenda'
import type { Banco, Linha } from './banco'

// Dados fictícios da simulação, sempre relativos ao dia de hoje (mesmos nomes do supabase/seed.sql).
const RITA = '00000000-0000-0000-0000-000000000001'
const PAULO = '00000000-0000-0000-0000-000000000002'
const ANDRE = '00000000-0000-0000-0000-000000000003'
const MARIA_USUARIO = '00000000-0000-0000-0000-000000000004'
const CARLA = '00000000-0000-0000-0000-000000000005'
export const USUARIOS_FICTICIOS = [RITA, PAULO, ANDRE, MARIA_USUARIO, CARLA]
const P = (n: number) => `10000000-0000-0000-0000-00000000000${n}`

const PACIENTES: [number, string, string, string, string][] = [
  [1, 'Maria Oliveira', '68666868813', '1968-04-12', 'F'],
  [2, 'João Pereira', '84880480843', '1955-09-30', 'M'],
  [3, 'Ana Santos', '80602886449', '1990-01-22', 'F'],
  [4, 'Carlos Ferreira', '88860086868', '1982-07-08', 'M'],
  [5, 'Luiza Almeida', '04644446084', '2001-11-15', 'F'],
  [6, 'Pedro Gomes', '48022682896', '1975-03-03', 'M'],
  [7, 'Fernanda Ribeiro', '60602842808', '1988-12-01', 'F'],
  [8, 'Roberto Dias', '04886080405', '1949-06-25', 'M'],
]

// Agenda de hoje (como o agenda_demo do banco), toda com o médico que atua no papel Médico.
const HOJE: [number, string, string, string | null, string | null][] = [
  [2, '08:00', 'aguardando', 'verde', 'Controle de pressão'],
  [8, '08:30', 'aguardando', 'vermelho', 'Dor de cabeça forte e tontura'],
  [3, '09:00', 'aguardando', 'amarelo', 'Febre e dor de garganta há 2 dias'],
  [5, '09:30', 'chegou', null, null],
  [4, '10:00', 'chegou', null, null],
  [6, '10:30', 'agendado', null, null],
  [1, '11:00', 'aguardando', 'azul', 'Retorno com exames'],
  [7, '11:30', 'agendado', null, null],
]

// shortcut: CID-10 reduzido na simulação; os 14 mil códigos ficam só no banco real.
const CID: [string, string][] = [
  ['A09', 'Diarréia e gastroenterite de origem infecciosa presumível'],
  ['B34.9', 'Infecção viral não especificada'],
  ['D50.9', 'Anemia por deficiência de ferro não especificada'],
  ['E03.9', 'Hipotireoidismo não especificado'],
  ['E11.9', 'Diabetes mellitus não-insulino-dependente - sem complicações'],
  ['E66.9', 'Obesidade não especificada'],
  ['E78.0', 'Hipercolesterolemia pura'],
  ['E78.5', 'Hiperlipidemia não especificada'],
  ['F32.9', 'Episódio depressivo não especificado'],
  ['F41.1', 'Ansiedade generalizada'],
  ['F41.9', 'Transtorno ansioso não especificado'],
  ['F51.0', 'Insônia não-orgânica'],
  ['G43.9', 'Enxaqueca, sem especificação'],
  ['G44.1', 'Cefaléia vascular, não classificada em outra parte'],
  ['G44.2', 'Cefaléia tensional'],
  ['H10.9', 'Conjuntivite não especificada'],
  ['H66.9', 'Otite média não especificada'],
  ['I10', 'Hipertensão essencial (primária)'],
  ['I20.9', 'Angina pectoris, não especificada'],
  ['I48', 'Flutter e fibrilação atrial'],
  ['I50.9', 'Insuficiência cardíaca não especificada'],
  ['I83.9', 'Varizes dos membros inferiores sem úlcera ou inflamação'],
  ['J00', 'Nasofaringite aguda [resfriado comum]'],
  ['J01.9', 'Sinusite aguda não especificada'],
  ['J02.9', 'Faringite aguda não especificada'],
  ['J03.9', 'Amigdalite aguda não especificada'],
  ['J06.9', 'Infecção aguda das vias aéreas superiores não especificada'],
  ['J11.1', 'Influenza com outras manifestações respiratórias, devida a vírus não identificado'],
  ['J18.9', 'Pneumonia não especificada'],
  ['J20.9', 'Bronquite aguda não especificada'],
  ['J30.4', 'Rinite alérgica não especificada'],
  ['J45.9', 'Asma não especificada'],
  ['K21.9', 'Doença de refluxo gastroesofágico sem esofagite'],
  ['K29.7', 'Gastrite não especificada'],
  ['K30', 'Dispepsia'],
  ['K59.0', 'Constipação'],
  ['L23.9', 'Dermatite alérgica de contato, de causa não especificada'],
  ['L50.9', 'Urticária não especificada'],
  ['M10.9', 'Gota, não especificada'],
  ['M17.9', 'Gonartrose não especificada'],
  ['M25.5', 'Dor articular'],
  ['M54.2', 'Cervicalgia'],
  ['M54.5', 'Dor lombar baixa'],
  ['M79.1', 'Mialgia'],
  ['N39.0', 'Infecção do trato urinário de localização não especificada'],
  ['N95.1', 'Estados da menopausa e do climatério feminino'],
  ['R05', 'Tosse'],
  ['R07.4', 'Dor torácica, não especificada'],
  ['R10.4', 'Outras dores abdominais e as não especificadas'],
  ['R11', 'Náusea e vômitos'],
  ['R42', 'Tontura e instabilidade'],
  ['R50.9', 'Febre não especificada'],
  ['R51', 'Cefaléia'],
  ['R53', 'Mal estar, fadiga'],
  ['T78.4', 'Alergia não especificada'],
  ['Z00.0', 'Exame médico geral'],
  ['Z01.4', 'Exame ginecológico (geral) (de rotina)'],
  ['Z13.6', 'Exame especial de rastreamento de doenças cardiovasculares'],
  ['Z71.3', 'Aconselhamento e supervisão dietética'],
  ['Z76.0', 'Emissão de prescrição de repetição'],
]

const SINAIS: Record<string, Linha> = {
  vermelho: { pressao_sistolica: 185, pressao_diastolica: 115, freq_cardiaca: 102, saturacao: 97, temperatura: 36.6 },
  amarelo: { pressao_sistolica: 130, pressao_diastolica: 85, freq_cardiaca: 80, saturacao: 93, temperatura: 38.6 },
  verde: { pressao_sistolica: 130, pressao_diastolica: 85, freq_cardiaca: 80, saturacao: 97, temperatura: 36.6 },
  azul: { pressao_sistolica: 130, pressao_diastolica: 85, freq_cardiaca: 80, saturacao: 97, temperatura: 36.6 },
}

export function gerarDados(agora: Date): Banco {
  // horário local em ISO, deslocando dias a partir de hoje
  const em = (dias: number, hora: string, minutos = 0) => {
    const d = new Date(`${hojeLocal(agora)}T${hora}:00`)
    d.setDate(d.getDate() + dias)
    return new Date(d.getTime() + minutos * 60_000).toISOString()
  }
  const dataLocal = (dias: number) => hojeLocal(new Date(em(dias, '12:00')))

  const banco: Banco = {
    perfis: [
      { id: RITA, nome: 'Rita Souza', papel: 'recepcao', registro_profissional: null, demo: false },
      { id: PAULO, nome: 'Enf. Paulo Lima', papel: 'enfermagem', registro_profissional: 'COREN-SP 123456', demo: false },
      { id: ANDRE, nome: 'Dr. André Costa', papel: 'medico', registro_profissional: 'CRM-SP 654321', demo: false },
      { id: MARIA_USUARIO, nome: 'Maria Oliveira', papel: 'paciente', registro_profissional: null, demo: false },
      { id: CARLA, nome: 'Carla Mendes', papel: 'gestor', registro_profissional: null, demo: false },
    ],
    pacientes: PACIENTES.map(([n, nome, cpf, nascimento, sexo]) => ({
      id: P(n), nome, cpf, cns: null, nascimento, sexo, telefone: `(11) 90000-000${n}`,
      email: null, usuario_id: n === 1 ? MARIA_USUARIO : null, criado_em: em(-60, '09:00'),
    })),
    agendamentos: [],
    triagens: [],
    atendimentos: [],
    exames: [],
    cid10: CID.map(([codigo, descricao]) => ({ codigo, descricao })),
    auditoria: [],
  }

  const agendar = (paciente: number, dias: number, hora: string, status: string, chegou: boolean) => {
    const a = {
      id: crypto.randomUUID(), paciente_id: P(paciente), profissional_id: ANDRE,
      inicio: em(dias, hora), fim: em(dias, hora, 30), status,
      chegada_em: chegou ? em(dias, hora, -10) : null, criado_em: em(dias - 7, '09:00'),
    }
    banco.agendamentos.push(a)
    return a
  }

  // Histórico: dois atendimentos assinados e uma falta nos últimos 30 dias.
  const historico: [number, number, string, string, string, string][] = [
    [1, -14, '10:00', 'E11.9', 'Glicemia melhorando com a medicação.', 'Manter metformina. Repetir hemoglobina glicada em 3 meses.'],
    [2, -7, '09:00', 'I10', 'Pressão 150/95 em casa nas últimas semanas.', 'Ajuste da losartana. Retorno em 30 dias.'],
  ]
  for (const [paciente, dias, hora, cid, anamnese, conduta] of historico) {
    const a = agendar(paciente, dias, hora, 'concluido', true)
    banco.atendimentos.push({
      id: crypto.randomUUID(), agendamento_id: a.id, paciente_id: P(paciente), medico_id: ANDRE,
      anamnese, exame_fisico: 'Bom estado geral.', conduta, cids: [cid], adendo_de: null,
      criado_em: em(dias, hora, 10), assinado_em: em(dias, hora, 30),
    })
  }
  agendar(6, -3, '14:00', 'faltou', false)

  // Agenda de hoje
  for (const [paciente, hora, status, risco, queixa] of HOJE) {
    const a = agendar(paciente, 0, hora, status, status !== 'agendado')
    if (risco) {
      banco.triagens.push({
        id: crypto.randomUUID(), agendamento_id: a.id, ...SINAIS[risco], queixa, risco,
        feita_por: PAULO, criada_em: em(0, hora, -5),
      })
    }
  }

  // Próxima consulta da Maria (para ela poder cancelar no portal)
  agendar(1, 7, '10:00', 'agendado', false)

  // Exames da Maria, a cada 3 meses, para os gráficos
  const glicada = [8.1, 7.6, 7.0, 6.6]
  const glicemia = [162, 141, 128, 115]
  glicada.forEach((valor, i) => {
    const data = dataLocal(-30 - (3 - i) * 90)
    banco.exames.push(
      { id: crypto.randomUUID(), paciente_id: P(1), nome: 'Hemoglobina glicada', valor, unidade: '%', referencia: '< 5,7', data },
      { id: crypto.randomUUID(), paciente_id: P(1), nome: 'Glicemia de jejum', valor: glicemia[i], unidade: 'mg/dL', referencia: '70 a 99', data },
    )
  })

  return banco
}
