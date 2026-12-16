import { FirstAid, Info, Warning, WarningOctagon } from '@phosphor-icons/react'
import { NOME_RISCO, type Risco } from './triagem'

const ICONE = { vermelho: WarningOctagon, amarelo: Warning, verde: FirstAid, azul: Info }

// Cor sempre acompanhada de nome e ícone: quem não distingue cores também entende.
export function EtiquetaRisco({ risco }: { risco: Risco }) {
  const Icone = ICONE[risco]
  return <span className={`pill risco r-${risco}`}><Icone aria-hidden className="ic" weight="bold" />{NOME_RISCO[risco]}</span>
}
