import { supabase } from './supabase'
import { soDigitos } from './cpf'

export type Paciente = {
  id: string
  nome: string
  cpf: string
  cns: string | null
  nascimento: string
  sexo: 'F' | 'M' | 'I'
  telefone: string | null
  email: string | null
}

export type Medico = { id: string; nome: string }

const CAMPOS_PACIENTE = 'id, nome, cpf, cns, nascimento, sexo, telefone, email'

/** Busca por nome (parte do nome) ou por CPF (começo do número, com ou sem máscara). */
export async function buscarPacientes(termo: string): Promise<Paciente[]> {
  const t = termo.trim()
  const digitos = soDigitos(t)
  let q = supabase.from('pacientes').select(CAMPOS_PACIENTE).order('nome').limit(20)
  if (digitos && /^[\d.\-\s]+$/.test(t)) q = q.like('cpf', `${digitos}%`)
  else if (t) q = q.ilike('nome', `%${t}%`)
  const { data, error } = await q
  if (error) throw error
  return data
}

export async function pacientePorId(id: string): Promise<Paciente | null> {
  const { data } = await supabase.from('pacientes').select(CAMPOS_PACIENTE).eq('id', id).maybeSingle()
  return data
}

export async function listarMedicos(): Promise<Medico[]> {
  const { data, error } = await supabase.from('perfis').select('id, nome').eq('papel', 'medico').order('nome')
  if (error) throw error
  return data
}

/** Mensagem para o usuário a partir do código de erro do Postgres. */
export function mensagemDeErro(e: { code?: string } | null, padrao = 'Não foi possível salvar. Tente de novo.') {
  if (e?.code === '23505') return 'Já existe um cadastro com esse CPF ou CNS.'
  if (e?.code === '23P01') return 'Esse horário acabou de ser ocupado. Escolha outro.'
  if (e?.code === '42501') return 'Seu papel não permite essa ação.'
  if (e?.code === '23514') return 'Algum valor está fora da faixa possível. Confira os números.'
  return padrao
}
