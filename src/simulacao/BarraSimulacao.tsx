import { MENU, NOME_PAPEL, type Papel } from '../menu'
import { recomecar, trocarPapel } from '.'
import { sairDaSimulacao } from './estado'

export default function BarraSimulacao({ papel }: { papel: Papel }) {
  return (
    <div className="barra-simulacao" role="region" aria-label="Simulação">
      <strong>Simulação · nada é salvo</strong>
      <div className="papeis" role="group" aria-label="Ver o sistema como">
        {(Object.keys(MENU) as Papel[]).map((p) => (
          <button key={p} type="button" aria-pressed={p === papel} onClick={() => trocarPapel(p)}>
            {NOME_PAPEL[p]}
          </button>
        ))}
      </div>
      <button type="button" className="secundario" onClick={() => confirm('Apagar tudo o que você fez e começar de novo?') && recomecar()}>
        Recomeçar
      </button>
      <button type="button" className="secundario" onClick={sairDaSimulacao}>Sair da simulação</button>
    </div>
  )
}
