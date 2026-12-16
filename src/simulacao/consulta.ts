import type { Banco, Linha } from './banco'

// Imita o construtor de consultas do supabase-js só no que as telas usam.
export type Erro = { code: string; message: string }
type Op = 'insert' | 'update' | 'delete'
export type Gatilhos = {
  antes(tabela: string, op: Op, nova: Linha | null, antiga: Linha | null): Erro | null
  depois(tabela: string, op: Op, linha: Linha): void
}
type Resultado = { data: unknown; error: Erro | null }
// O que o usuário atual pode ler (imita a RLS só onde as telas dependem dela).
export type Visivel = (tabela: string, linha: Linha) => boolean

// Relações de um nível que as telas pedem dentro do select.
const RELACOES: Record<string, Record<string, { tabela: string; local: string; remota: string }>> = {
  agendamentos: {
    pacientes: { tabela: 'pacientes', local: 'paciente_id', remota: 'id' },
    perfis: { tabela: 'perfis', local: 'profissional_id', remota: 'id' },
    triagens: { tabela: 'triagens', local: 'id', remota: 'agendamento_id' },
  },
  atendimentos: { perfis: { tabela: 'perfis', local: 'medico_id', remota: 'id' } },
}

const PADROES: Record<string, () => Linha> = {
  agendamentos: () => ({ status: 'agendado', criado_em: agora() }),
  pacientes: () => ({ criado_em: agora() }),
  triagens: () => ({ criada_em: agora() }),
  atendimentos: () => ({ criado_em: agora(), assinado_em: null, adendo_de: null, cids: [] }),
  auditoria: () => ({ quando: agora() }),
}
const agora = () => new Date().toISOString()

function erro(code: string, message: string): Resultado {
  if (code.startsWith('PGRST')) console.error(`[simulação] ${message}`)
  return { data: null, error: { code, message } }
}

// "id, pacientes(nome, cpf), status" → colunas e relações
function lerColunas(texto: string) {
  const partes = texto.match(/[a-z_0-9]+\([^)]*\)|[a-z_0-9*]+/g) ?? []
  return partes.map((p) => {
    const m = p.match(/^([a-z_0-9]+)\(([^)]*)\)$/)
    return m ? { nome: m[1], filhas: m[2].split(',').map((c) => c.trim()) } : { nome: p, filhas: null }
  })
}

function escolher(l: Linha, cols: string[]): Linha {
  return cols.includes('*') ? { ...l } : Object.fromEntries(cols.map((c) => [c, l[c] ?? null]))
}

class Consulta implements PromiseLike<Resultado> {
  private filtros: ((l: Linha) => boolean)[] = []
  private ordens: { col: string; asc: boolean }[] = []
  private limite: number | null = null
  private colunas: string | null = null
  private um: 'single' | 'maybe' | null = null
  private escrita: { op: Op; valor?: Linha | Linha[] } | null = null

  constructor(
    private banco: Banco,
    private tabela: string,
    private gatilhos: Gatilhos,
    private aoGravar: () => void,
    private visivel: Visivel,
  ) {}

  select(colunas = '*') { this.colunas = colunas; return this }
  insert(valor: Linha | Linha[]) { this.escrita = { op: 'insert', valor }; return this }
  update(valor: Linha) { this.escrita = { op: 'update', valor }; return this }
  delete() { this.escrita = { op: 'delete' }; return this }
  eq(c: string, v: unknown) { this.filtros.push((l) => l[c] === v); return this }
  neq(c: string, v: unknown) { this.filtros.push((l) => l[c] !== v); return this }
  in(c: string, vs: unknown[]) { this.filtros.push((l) => vs.includes(l[c])); return this }
  gte(c: string, v: string | number) { this.filtros.push((l) => l[c] != null && (l[c] as string) >= v); return this }
  lt(c: string, v: string | number) { this.filtros.push((l) => l[c] != null && (l[c] as string) < v); return this }
  like(c: string, padrao: string) { return this.padrao(c, padrao, '') }
  ilike(c: string, padrao: string) { return this.padrao(c, padrao, 'i') }
  // shortcut: ilike também ignora acento, como um ilike sobre unaccent(); o banco real precisaria da extensão unaccent
  private padrao(c: string, padrao: string, flags: string) {
    const tira = (t: string) => (flags ? t.normalize('NFD').replace(/[̀-ͯ]/g, '') : t)
    padrao = tira(padrao)
    const re = new RegExp('^' + padrao.split('%').map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$', flags)
    this.filtros.push((l) => re.test(tira(String(l[c] ?? ''))))
    return this
  }
  order(col: string, op?: { ascending?: boolean }) { this.ordens.push({ col, asc: op?.ascending ?? true }); return this }
  limit(n: number) { this.limite = n; return this }
  single() { this.um = 'single'; return this }
  maybeSingle() { this.um = 'maybe'; return this }

  then<A = Resultado, B = never>(ok?: ((r: Resultado) => A | PromiseLike<A>) | null, falha?: ((e: unknown) => B | PromiseLike<B>) | null) {
    return Promise.resolve().then(() => this.executar()).then(ok, falha)
  }

  private linhas() { return (this.banco[this.tabela] ??= []) }

  private executar(): Resultado {
    let alvo: Linha[]
    if (this.escrita) {
      const r = this.escrever()
      if ('error' in r) return r
      alvo = r.linhas
      if (this.colunas === null) return { data: null, error: null }
    } else {
      alvo = this.linhas().filter((l) => this.visivel(this.tabela, l) && this.filtros.every((f) => f(l)))
    }

    for (const { col, asc } of [...this.ordens].reverse()) {
      alvo = [...alvo].sort((a, b) => {
        const x = a[col] as string, y = b[col] as string
        return (x === y ? 0 : x == null ? 1 : y == null ? -1 : x < y ? -1 : 1) * (asc ? 1 : -1)
      })
    }
    if (this.limite !== null) alvo = alvo.slice(0, this.limite)

    const projetado = this.projetar(alvo)
    if ('error' in projetado) return projetado
    const data = projetado.linhas
    if (this.um === 'maybe') return { data: data[0] ?? null, error: null }
    if (this.um === 'single') return data.length === 1 ? { data: data[0], error: null } : erro('PGRST116', 'Esperava exatamente uma linha.')
    return { data, error: null }
  }

  private projetar(linhas: Linha[]): { linhas: Linha[] } | Resultado {
    const cols = lerColunas(this.colunas ?? '*')
    for (const c of cols) {
      if (c.filhas && !RELACOES[this.tabela]?.[c.nome]) return erro('PGRST200', `Relação ${this.tabela}.${c.nome} não existe na simulação.`)
    }
    return {
      linhas: linhas.map((l) => {
        const saida = escolher(l, cols.filter((c) => !c.filhas).map((c) => c.nome))
        for (const c of cols.filter((c) => c.filhas)) {
          const r = RELACOES[this.tabela][c.nome]
          const achada = (this.banco[r.tabela] ?? []).find((o) => o[r.remota] === l[r.local])
          saida[c.nome] = achada ? escolher(achada, c.filhas!) : null
        }
        return saida
      }),
    }
  }

  private escrever(): { linhas: Linha[] } | Resultado {
    const { op, valor } = this.escrita!
    const tabela = this.linhas()
    if (op === 'insert') {
      const novas = (Array.isArray(valor) ? valor : [valor!]).map((v) => ({ id: crypto.randomUUID(), ...PADROES[this.tabela]?.(), ...v }))
      for (const n of novas) {
        const e = this.gatilhos.antes(this.tabela, 'insert', n, null)
        if (e) return { data: null, error: e }
      }
      tabela.push(...novas)
      novas.forEach((n) => this.gatilhos.depois(this.tabela, 'insert', n))
      this.aoGravar() // depois dos gatilhos, para gravar também o que eles mudaram
      return { linhas: novas }
    }
    const alvo = tabela.filter((l) => this.filtros.every((f) => f(l)))
    const mudadas = alvo.map((l) => (op === 'update' ? { ...l, ...(valor as Linha) } : l))
    for (let i = 0; i < alvo.length; i++) {
      const e = this.gatilhos.antes(this.tabela, op, op === 'update' ? mudadas[i] : null, alvo[i])
      if (e) return { data: null, error: e }
    }
    if (op === 'update') alvo.forEach((l, i) => Object.assign(l, mudadas[i]))
    else this.banco[this.tabela] = tabela.filter((l) => !alvo.includes(l))
    alvo.forEach((l) => this.gatilhos.depois(this.tabela, op, l))
    if (alvo.length) this.aoGravar()
    return { linhas: alvo }
  }
}

export function criarFrom(banco: Banco, gatilhos: Gatilhos, aoGravar: () => void, visivel: Visivel = () => true) {
  return (tabela: string) => new Consulta(banco, tabela, gatilhos, aoGravar, visivel)
}
