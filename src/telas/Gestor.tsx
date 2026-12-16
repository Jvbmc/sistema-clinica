import { useEffect, useState } from 'react'
import { supabase } from '../supabase'
import { mensagemDeErro } from '../dados'
import { preencherDias } from '../agenda'
import { NOME_PAPEL, type Papel } from '../menu'
import { ORDEM, type Risco } from '../triagem'
import { MagnifyingGlass } from '@phosphor-icons/react'
import { EtiquetaRisco } from '../Risco'
import { avisar } from '../aviso'
import { chamar, iniciais, usePerfil } from '../perfil'
import { semAcento } from '../movimento'
import { saudacao } from '../movimento'

type Dados = {
  dias: number
  por_dia: { dia: string; atendimentos: number }[]
  consultas_passadas: number
  faltas: number
  espera_media_min: number | null
  riscos: Partial<Record<Risco, number>>
}

const dataBR = (d: string) => new Date(d + 'T00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })

export function Indicadores() {
  const [dias, setDias] = useState(30)
  const [dados, setDados] = useState<Dados | null>(null)
  const [erro, setErro] = useState('')

  useEffect(() => {
    setDados(null)
    supabase.rpc('indicadores', { p_dias: dias }).then(({ data, error }) => {
      if (error) return setErro(mensagemDeErro(error, 'Não foi possível carregar os indicadores.'))
      setErro('')
      setDados(data as Dados)
    })
  }, [dias])

  const taxa = dados && dados.consultas_passadas ? Math.round((dados.faltas / dados.consultas_passadas) * 100) : null
  const totalRiscos = dados ? Object.values(dados.riscos).reduce((s, n) => s + (n ?? 0), 0) : 0
  const maiorRisco = dados ? Math.max(1, ...Object.values(dados.riscos).map((n) => n ?? 0)) : 1

  const perfil = usePerfil()
  return (
    <section>
      <div className="topo">
        <div>
          <h1>{saudacao()}, {chamar(perfil.nome)}</h1>
          <p className="sub">Como a clínica foi nos últimos {dias} dias.</p>
        </div>
        <div className="opcoes" role="group" aria-label="Período">
          {[7, 30, 90].map((d) => <button key={d} className="opcao" aria-pressed={d === dias} onClick={() => setDias(d)}>{d} dias</button>)}
        </div>
      </div>
      {erro && <p role="alert" className="erro">{erro}</p>}
      {!dados && !erro && <p className="fraco">Carregando…</p>}
      {dados && (
        <>
          <div className="numeros entrada">
            <div className="numero"><span className="fraco">Atendimentos</span><b>{dados.por_dia.reduce((s, p) => s + p.atendimentos, 0)}</b></div>
            <div className="numero">
              <span className="fraco">Faltas</span><b>{taxa === null ? '—' : `${taxa}%`}</b>
              <span className="fraco">{dados.faltas} de {dados.consultas_passadas} consultas</span>
            </div>
            <div className="numero">
              <span className="fraco">Espera média</span><b>{dados.espera_media_min === null ? '—' : `${dados.espera_media_min} min`}</b>
              <span className="fraco">da chegada ao médico</span>
            </div>
          </div>
          <GraficoDias key={dias} pontos={preencherDias(dados.por_dia, dados.dias)} />
          <section className="cartao" aria-labelledby="riscos">
            <h2 id="riscos">Classificação de risco nas triagens</h2>
            {totalRiscos === 0 ? (
              <p className="fraco">Nenhuma triagem no período.</p>
            ) : ORDEM.map((r) => {
              const n = dados.riscos[r] ?? 0
              return (
                <div key={r} className={`hbar r-${r}`}>
                  <EtiquetaRisco risco={r} />
                  <div className="trilho" aria-hidden><div className="enche" style={{ width: `${(n / maiorRisco) * 100}%` }} /></div>
                  <b>{n}</b>
                  <span className="sr">{Math.round((n / totalRiscos) * 100)}% das triagens</span>
                </div>
              )
            })}
          </section>
        </>
      )}
    </section>
  )
}

// Uma série: barras no verde da casa, sem legenda; rótulo direto só no maior valor. As barras crescem do eixo ao aparecer.
const COR = '#3d6b4f'
const L = 640
const A = 180
const M = { topo: 18, base: 22, esq: 8, dir: 8 }

function GraficoDias({ pontos }: { pontos: { dia: string; atendimentos: number }[] }) {
  const [ativo, setAtivo] = useState<number | null>(null)
  const max = Math.max(1, ...pontos.map((p) => p.atendimentos))
  const passo = (L - M.esq - M.dir) / pontos.length
  const largura = Math.max(2, passo - 2) // 2px de respiro entre barras
  const y = (v: number) => A - M.base - (v / max) * (A - M.topo - M.base)
  const maior = pontos.map((p) => p.atendimentos).lastIndexOf(max)

  return (
    <figure className="grafico cartao" style={{ margin: '20px 0' }}>
      <figcaption><h2 style={{ margin: 0 }}>Atendimentos por dia</h2></figcaption>
      <div className="grafico-area">
        <svg viewBox={`0 0 ${L} ${A}`} role="img" aria-label={`Atendimentos por dia, máximo de ${max} em ${dataBR(pontos[maior]?.dia ?? '')}. Veja a tabela abaixo.`}>
          <line x1={M.esq} x2={L - M.dir} y1={A - M.base} y2={A - M.base} stroke="#cfc6b6" />
          {pontos.map((p, i) => {
            const x = M.esq + i * passo + (passo - largura) / 2
            const h = A - M.base - y(p.atendimentos)
            const r = Math.min(4, largura / 2, h)
            return (
              <g key={p.dia}>
                {/* topo arredondado, base reta apoiada no eixo */}
                {h > 0 && (
                  <path
                    className="bar-svg" style={{ animationDelay: `${Math.min(i * 12, 360)}ms` }}
                    fill={COR} opacity={ativo === null || ativo === i ? 1 : 0.55}
                    d={`M${x},${A - M.base} V${y(p.atendimentos) + r} Q${x},${y(p.atendimentos)} ${x + r},${y(p.atendimentos)}
                        H${x + largura - r} Q${x + largura},${y(p.atendimentos)} ${x + largura},${y(p.atendimentos) + r} V${A - M.base} Z`}
                  />
                )}
                <rect
                  x={M.esq + i * passo} y={M.topo} width={passo} height={A - M.topo - M.base}
                  fill="transparent" tabIndex={0} aria-label={`${dataBR(p.dia)}: ${p.atendimentos}`}
                  onMouseEnter={() => setAtivo(i)} onMouseLeave={() => setAtivo(null)}
                  onFocus={() => setAtivo(i)} onBlur={() => setAtivo(null)}
                />
              </g>
            )
          })}
          {maior >= 0 && ( /* -1 quando nenhum dia teve atendimento */
            <text x={M.esq + (maior + 0.5) * passo} y={y(max) - 5} textAnchor="middle" fontSize={14} fontWeight={700} fill="#2b2a26">{max}</text>
          )}
          <text x={M.esq} y={A - 5} fontSize={13} fill="#5d5a52">{dataBR(pontos[0].dia)}</text>
          <text x={L - M.dir} y={A - 5} fontSize={13} fill="#5d5a52" textAnchor="end">{dataBR(pontos.at(-1)!.dia)}</text>
        </svg>
        {ativo !== null && (
          <div className="dica" style={{ left: `${((M.esq + (ativo + 0.5) * passo) / L) * 100}%`, top: `${(y(pontos[ativo].atendimentos) / A) * 100}%` }}>
            {dataBR(pontos[ativo].dia)}<br /><strong>{pontos[ativo].atendimentos} atendimento{pontos[ativo].atendimentos === 1 ? '' : 's'}</strong>
          </div>
        )}
      </div>
      <details>
        <summary>Ver tabela</summary>
        <table>
          <thead><tr><th>Dia</th><th>Atendimentos</th></tr></thead>
          <tbody>{pontos.map((p) => <tr key={p.dia}><td>{dataBR(p.dia)}</td><td>{p.atendimentos}</td></tr>)}</tbody>
        </table>
      </details>
    </figure>
  )
}

type Perfil = { id: string; nome: string; papel: Papel; registro_profissional: string | null }

export function Usuarios() {
  const [eu, setEu] = useState<string | null>(null)
  const [perfis, setPerfis] = useState<Perfil[] | null>(null)
  const [erro, setErro] = useState('')

  async function carregar() {
    const { data: s } = await supabase.auth.getSession()
    setEu(s.session?.user.id ?? null)
    const { data, error } = await supabase.from('perfis').select('id, nome, papel, registro_profissional').neq('papel', 'paciente').order('nome')
    if (error) return setErro('Não foi possível carregar os usuários.')
    setPerfis(data as Perfil[])
  }
  useEffect(() => { carregar() }, [])

  async function salvar(id: string, campos: Partial<Perfil>) {
    setErro('')
    const { data, error } = await supabase.from('perfis').update(campos).eq('id', id).select('id')
    if (error) return setErro(mensagemDeErro(error, 'Não foi possível salvar.'))
    if (!data.length) return setErro('Sem permissão para alterar este usuário.')
    avisar('Registro profissional salvo.')
    carregar()
  }

  return (
    <section>
      <h1>Usuários</h1>
      <p className="sub">Quem trabalha na clínica e o que cada um pode fazer. O registro profissional pode ser corrigido aqui.</p>
      {erro && <p role="alert" className="erro">{erro}</p>}
      {!perfis ? <p className="fraco">Carregando…</p> : (
        <ul className="lista entrada">
          {perfis.map((p) => (
            <li key={p.id}>
              <span className="lado">
                <span className="iniciais" aria-hidden>{iniciais(p.nome)}</span>
                <span><b>{p.nome}</b>{p.id === eu && <span className="fraco"> (você)</span>}<br /><span className="fraco">{NOME_PAPEL[p.papel]}</span></span>
              </span>
              {p.id === eu ? <span className="fraco">{p.registro_profissional ?? 'Sem registro'}</span> : (
                <label className="campo" style={{ fontWeight: 400, minWidth: 220 }}>
                  <span className="sr">Registro profissional de {p.nome}</span>
                  <input defaultValue={p.registro_profissional ?? ''} placeholder="Registro (ex.: CRM-SP 123)"
                    onBlur={(e) => e.target.value !== (p.registro_profissional ?? '') && salvar(p.id, { registro_profissional: e.target.value || null })} />
                </label>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

type Registro = { quando: string; quem: string | null; papel: Papel | null; paciente: string | null }

export function Auditoria() {
  const [linhas, setLinhas] = useState<Registro[] | null>(null)
  const [filtro, setFiltro] = useState('')
  const [erro, setErro] = useState('')

  useEffect(() => {
    supabase.rpc('auditoria_prontuarios').then(({ data, error }) => {
      if (error) return setErro(mensagemDeErro(error, 'Não foi possível carregar a auditoria.'))
      setLinhas(data as Registro[])
    })
  }, [])

  const termo = semAcento(filtro.trim())
  const visiveis = linhas?.filter((l) => !termo || semAcento(`${l.quem} ${l.paciente}`).includes(termo))

  return (
    <section>
      <h1>Auditoria</h1>
      <p className="sub">Cada vez que alguém abre um prontuário, fica registrado aqui. Mostrando os 200 mais recentes.</p>
      <label className="busca">
        <span className="sr">Filtrar por profissional ou paciente</span>
        <MagnifyingGlass aria-hidden />
        <input type="search" value={filtro} onChange={(e) => setFiltro(e.target.value)} placeholder="Filtrar por profissional ou paciente" />
      </label>
      {erro && <p role="alert" className="erro">{erro}</p>}
      {!linhas && !erro && <p className="fraco">Carregando…</p>}
      {visiveis && (
        <ul className="lista entrada" style={{ marginTop: 18 }}>
          {visiveis.map((l, i) => (
            <li key={i}>
              <span><b>{l.quem ?? '(conta removida)'}</b>{l.papel && <span className="fraco"> · {NOME_PAPEL[l.papel]}</span>} abriu o prontuário de <b>{l.paciente ?? '—'}</b></span>
              <span className="fraco">{new Date(l.quando).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</span>
            </li>
          ))}
          {visiveis.length === 0 && <li className="vazio">Nenhum registro.</li>}
        </ul>
      )}
    </section>
  )
}
