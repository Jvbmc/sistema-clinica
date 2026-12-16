import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CalendarPlus, Check, Clock, SunHorizon, X } from '@phosphor-icons/react'
import { supabase } from '../supabase'
import { NOME_STATUS, hojeLocal, hora, limitesDoDia, type Status } from '../agenda'
import { mensagemDeErro } from '../dados'
import { avisar } from '../aviso'
import { confirmar } from '../confirmar'
import { chamar, usePerfil } from '../perfil'
import { saudacao, sair, useDestaque, useEntrada, useFlip } from '../movimento'

type Item = { id: string; inicio: string; status: Status; pacientes: { nome: string }; perfis: { nome: string } | null }

export const IconeStatus = ({ status }: { status: Status }) =>
  status === 'agendado' ? <Clock aria-hidden className="ic" weight="bold" />
    : status === 'faltou' || status === 'cancelado' ? <X aria-hidden className="ic" weight="bold" />
      : <Check aria-hidden className="ic" weight="bold" />

export const EtiquetaStatus = ({ status }: { status: Status }) =>
  <span className={`pill s-${status}`}><IconeStatus status={status} />{status === 'faltou' ? 'Não veio' : NOME_STATUS[status]}</span>

export function Agenda() {
  const perfil = usePerfil()
  const [params, setParams] = useSearchParams()
  const dia = params.get('dia') ?? hojeLocal()
  const ehHoje = dia === hojeLocal()
  const [itens, setItens] = useState<Item[] | null>(null)
  const [erro, setErro] = useState('')
  const [mudou, setMudou] = useDestaque()
  const ocupado = useRef(false)
  // o Desfazer de um aviso antigo pode rodar depois de trocar de dia: busca sempre o dia da tela
  const diaAtual = useRef(dia)
  diaAtual.current = dia

  async function buscar() {
    const [de, ate] = limitesDoDia(diaAtual.current)
    const { data, error } = await supabase
      .from('agendamentos')
      .select('id, inicio, status, pacientes(nome), perfis(nome)')
      .gte('inicio', de)
      .lt('inicio', ate)
      .order('inicio')
    if (error) { setErro('Não foi possível carregar a agenda.'); return null }
    return data as unknown as Item[]
  }
  useEffect(() => { buscar().then((d) => d && setItens(d)) }, [dia])

  const proximo = ehHoje ? itens?.find((i) => i.status === 'agendado') : undefined
  const cartao = useEntrada<HTMLDivElement>(proximo?.id ?? 'fim')
  const lista = useFlip<HTMLUListElement>([itens], mudou)

  async function mudar(item: Item, status: Status, texto: string, podeDesfazer: boolean) {
    if (ocupado.current) return // clique duplo no meio da troca
    ocupado.current = true
    const extra = status === 'chegou' ? { chegada_em: new Date().toISOString() } : status === 'agendado' ? { chegada_em: null } : {}
    const { error } = await supabase.from('agendamentos').update({ status, ...extra }).eq('id', item.id)
    if (error) { setErro(mensagemDeErro(error, 'Não foi possível mudar a consulta.')); ocupado.current = false; return }
    setErro('')
    const novos = await buscar()
    // o cartão só troca de conteúdo se o próximo paciente mudou
    if (novos && diaAtual.current === hojeLocal() && novos.find((i) => i.status === 'agendado')?.id !== proximo?.id) await sair(cartao.current)
    setMudou(item.id)
    if (novos) setItens(novos)
    ocupado.current = false
    avisar(texto, podeDesfazer ? () => mudar(item, 'agendado', `Pronto, ${primeiro(item)} voltou para a agenda.`, false) : undefined)
  }

  async function cancelar(item: Item) {
    if (await confirmar({ titulo: 'Cancelar esta consulta?', texto: `${item.pacientes.nome}, às ${hora(item.inicio)}. O horário fica livre.`, sim: 'Sim, cancelar', perigo: true }))
      mudar(item, 'cancelado', `Consulta de ${primeiro(item)} cancelada.`, true)
  }

  const chegaram = itens?.filter((i) => !['agendado', 'faltou', 'cancelado'].includes(i.status)).length ?? 0
  const ativos = itens?.filter((i) => i.status !== 'cancelado').length ?? 0
  return (
    <section>
      <div className="topo">
        <div>
          <h1>{ehHoje ? `${saudacao()}, ${chamar(perfil.nome)}` : 'Agenda'}</h1>
          <p className="sub" aria-live="polite">
            {itens === null ? 'Carregando…' : ehHoje
              ? `Hoje são ${ativos} ${ativos === 1 ? 'consulta' : 'consultas'}. ${chegaram} ${chegaram === 1 ? 'paciente já chegou' : 'pacientes já chegaram'}.`
              : `${ativos} ${ativos === 1 ? 'consulta' : 'consultas'} neste dia.`}
          </p>
        </div>
        <label className="campo">Ver outro dia
          <input type="date" value={dia} onChange={(e) => e.target.value && setParams({ dia: e.target.value })} />
        </label>
      </div>
      {erro && <p role="alert" className="erro">{erro}</p>}

      {ehHoje && itens && (
        <div className="cartao destaque">
          <div ref={cartao}>
            {proximo ? (
              <>
                <span className="quando"><Clock aria-hidden className="ic" /> Próximo, às {hora(proximo.inicio)}</span>
                <div className="nome">{proximo.pacientes.nome}</div>
                {proximo.perfis && <div>Consulta com {proximo.perfis.nome}</div>}
                <div className="acoes">
                  <button className="btn" onClick={(e) => e.detail < 2 && mudar(proximo, 'chegou', `Chegada de ${primeiro(proximo)} marcada.`, true)}>
                    <Check aria-hidden className="ic" weight="bold" /> Marcar chegada
                  </button>
                  <button className="btn sec" onClick={(e) => e.detail < 2 && mudar(proximo, 'faltou', `Falta de ${primeiro(proximo)} marcada.`, true)}>Não veio</button>
                  <button className="btn texto" onClick={() => cancelar(proximo)}>Cancelar consulta</button>
                </div>
              </>
            ) : (
              <div className="fim">
                <SunHorizon weight="fill" aria-hidden />
                <p className="nome">Ninguém mais esperado hoje</p>
                <p className="fraco">Bom trabalho, {chamar(perfil.nome)}.</p>
              </div>
            )}
          </div>
        </div>
      )}

      <h2>{!ehHoje ? 'Consultas' : proximo ? 'As outras consultas de hoje' : 'Todas as consultas de hoje'}</h2>
      <ul className="lista entrada" ref={lista}>
        {itens?.filter((i) => i.id !== proximo?.id).map((i) => (
          <li key={i.id} data-chave={i.id} className={i.status === 'cancelado' || i.status === 'faltou' ? 'apagado' : ''}>
            <span><span className="hora">{hora(i.inicio)}</span>{i.pacientes.nome}{i.perfis && <span className="fraco"> · {i.perfis.nome}</span>}</span>
            <span className="lado">
              {/* fora de ordem: quem chega antes do horário também pode ser marcado */}
              {i.status === 'agendado' && ehHoje && <button className="btn sec pequeno" onClick={(e) => e.detail < 2 && mudar(i, 'chegou', `Chegada de ${primeiro(i)} marcada.`, true)}>Marcar chegada</button>}
              {i.status === 'agendado' && <button className="btn texto pequeno" onClick={() => cancelar(i)}>Cancelar</button>}
              <EtiquetaStatus status={i.status} />
            </span>
          </li>
        ))}
        {itens?.length === 0 && <li className="vazio">Nenhuma consulta neste dia.</li>}
      </ul>
      <div className="acoes">
        <Link className="btn sec" to={`/agendar?dia=${dia}`}><CalendarPlus aria-hidden className="ic" /> Novo agendamento</Link>
      </div>
    </section>
  )
}

const primeiro = (i: Item) => i.pacientes.nome.split(' ')[0]
