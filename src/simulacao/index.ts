import type { Papel } from '../menu'
import { gravarBanco, lerBanco } from './banco'
import { avisarTrocaDePapel, criarCliente } from './cliente'
import { gerarDados } from './dados'
import { gravarPapelSimulado, papelSimulado, sairDaSimulacao } from './estado'

const banco = lerBanco() ?? gerarDados(new Date())
gravarBanco(banco)

export const cliente = criarCliente(banco, papelSimulado, () => gravarBanco(banco), sairDaSimulacao)

export function trocarPapel(p: Papel): void {
  gravarPapelSimulado(p)
  avisarTrocaDePapel()
}

// Recarrega para que nenhuma tela fique mostrando dados antigos.
export function recomecar(): void {
  gravarBanco(gerarDados(new Date()))
  location.hash = '#/'
  location.reload()
}
