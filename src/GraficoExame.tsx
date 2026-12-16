import { useState } from 'react'

export type PontoExame = { data: string; valor: number }

// Um gráfico por exame (unidades diferentes nunca dividem eixo). Uma série só: sem legenda,
// o título nomeia a linha. Verde da casa sobre a superfície creme; tintas recessivas.
const COR = '#3d6b4f'
const TINTA2 = '#5d5a52'
const GRADE = '#ebe4d8'
const BASE = '#c2c2c2'

const L = 320
const A = 150
const M = { topo: 16, dir: 44, base: 24, esq: 40 }

const dataBR = (d: string) => new Date(d + 'T00:00').toLocaleDateString('pt-BR')
const num = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 2 })

export function GraficoExame({ nome, unidade, referencia, pontos }: {
  nome: string
  unidade: string
  referencia: string | null
  pontos: PontoExame[]
}) {
  const [ativo, setAtivo] = useState<number | null>(null)
  const ps = [...pontos].sort((a, b) => a.data.localeCompare(b.data))
  const tempos = ps.map((p) => new Date(p.data + 'T00:00').getTime())
  const valores = ps.map((p) => p.valor)

  let min = Math.min(...valores)
  let max = Math.max(...valores)
  const folga = (max - min) * 0.15 || Math.abs(max) * 0.1 || 1
  min -= folga
  max += folga
  const t0 = tempos[0]
  const t1 = tempos.at(-1)!
  const x = (t: number) => M.esq + (t1 === t0 ? (L - M.esq - M.dir) / 2 : ((t - t0) / (t1 - t0)) * (L - M.esq - M.dir))
  const y = (v: number) => M.topo + (1 - (v - min) / (max - min)) * (A - M.topo - M.base)
  const marcas = [0, 0.5, 1].map((f) => min + folga + f * (max - min - 2 * folga))
  const caminho = ps.map((p, i) => `${i ? 'L' : 'M'}${x(tempos[i]).toFixed(1)},${y(p.valor).toFixed(1)}`).join(' ')
  const ultimo = ps.length - 1

  return (
    <figure className="grafico cartao" style={{ margin: '0 0 20px' }}>
      <figcaption>
        <h3 style={{ display: 'inline' }}>{nome}</h3> <span className="fraco">({unidade}{referencia ? ` · referência ${referencia}` : ''})</span>
      </figcaption>
      <div className="grafico-area">
        <svg viewBox={`0 0 ${L} ${A}`} role="img" aria-label={`${nome}: ${ps.map((p) => `${dataBR(p.data)} ${num(p.valor)} ${unidade}`).join('; ')}`}>
          {marcas.map((v) => (
            <g key={v}>
              <line x1={M.esq} x2={L - M.dir} y1={y(v)} y2={y(v)} stroke={GRADE} strokeWidth={1} />
              <text x={M.esq - 6} y={y(v) + 4} textAnchor="end" fontSize={12} fill={TINTA2}>{num(v)}</text>
            </g>
          ))}
          <line x1={M.esq} x2={L - M.dir} y1={A - M.base} y2={A - M.base} stroke={BASE} strokeWidth={1} />
          <text x={x(t0)} y={A - 6} textAnchor={ps.length > 1 ? 'start' : 'middle'} fontSize={12} fill={TINTA2}>{dataBR(ps[0].data)}</text>
          {ps.length > 1 && (
            <text x={x(t1)} y={A - 6} textAnchor="end" fontSize={12} fill={TINTA2}>{dataBR(ps[ultimo].data)}</text>
          )}

          {ativo !== null && (
            <line x1={x(tempos[ativo])} x2={x(tempos[ativo])} y1={M.topo} y2={A - M.base} stroke={BASE} strokeWidth={1} />
          )}
          <path className="linha-g" pathLength={1} d={caminho} />
          {ps.map((p, i) => (
            <circle key={p.data} cx={x(tempos[i])} cy={y(p.valor)} r={ativo === i ? 6 : 5} fill="#fffdf9" stroke={COR} strokeWidth={2.5} />
          ))}
          {/* rótulo direto só no primeiro e no mais recente: mostra de onde veio e onde está */}
          {ultimo > 0 && <text x={x(t0)} y={y(ps[0].valor) - 10} textAnchor="middle" fontSize={13} fontWeight={700} fill="#2b2a26">{num(ps[0].valor)}</text>}
          <text x={x(t1) + 10} y={y(ps[ultimo].valor) + 5} fontSize={13} fontWeight={700} fill="#2b2a26">{num(ps[ultimo].valor)}</text>

          {/* alvos de toque maiores que a marca; focáveis pelo teclado */}
          {ps.map((p, i) => (
            <rect
              key={p.data}
              x={x(tempos[i]) - 14} y={M.topo} width={28} height={A - M.topo - M.base}
              fill="transparent" tabIndex={0}
              aria-label={`${dataBR(p.data)}: ${num(p.valor)} ${unidade}`}
              onMouseEnter={() => setAtivo(i)} onMouseLeave={() => setAtivo(null)}
              onFocus={() => setAtivo(i)} onBlur={() => setAtivo(null)}
            />
          ))}
        </svg>
        {ativo !== null && (
          <div className="dica" style={{ left: `${(x(tempos[ativo]) / L) * 100}%`, top: `${(y(ps[ativo].valor) / A) * 100}%` }}>
            {dataBR(ps[ativo].data)}<br /><strong>{num(ps[ativo].valor)} {unidade}</strong>
          </div>
        )}
      </div>
      <details>
        <summary>Ver tabela</summary>
        <table>
          <thead><tr><th>Data</th><th>Valor ({unidade})</th></tr></thead>
          <tbody>{ps.map((p) => <tr key={p.data}><td>{dataBR(p.data)}</td><td>{num(p.valor)}</td></tr>)}</tbody>
        </table>
      </details>
    </figure>
  )
}
