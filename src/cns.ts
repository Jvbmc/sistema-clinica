// Cartão Nacional de Saúde: 15 dígitos, começa com 1 ou 2 (definitivo) ou 7, 8, 9 (provisório),
// e a soma de cada dígito vezes o seu peso (15 até 1) é múltipla de 11. A regra oficial de geração do
// definitivo também cumpre essa soma, então ela basta para os dois tipos.
export function cnsValido(texto: string): boolean {
  const c = texto.replace(/\D/g, '')
  if (!/^[12789]\d{14}$/.test(c)) return false
  let soma = 0
  for (let i = 0; i < 15; i++) soma += Number(c[i]) * (15 - i)
  return soma % 11 === 0
}
