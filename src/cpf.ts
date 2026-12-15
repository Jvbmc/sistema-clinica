export const soDigitos = (texto: string) => texto.replace(/\D/g, '')

export const formatarCpf = (cpf: string) => cpf.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4')

// Mesma regra de cpf_valido() no banco; aqui é só para avisar antes de enviar.
export function cpfValido(texto: string): boolean {
  const c = soDigitos(texto)
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false
  for (const n of [9, 10]) {
    let soma = 0
    for (let i = 0; i < n; i++) soma += Number(c[i]) * (n + 1 - i)
    const resto = soma % 11
    if ((resto < 2 ? 0 : 11 - resto) !== Number(c[n])) return false
  }
  return true
}
