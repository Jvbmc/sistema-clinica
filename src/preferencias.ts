// "Reduzir movimento" segue o aparelho; sem React, para a página de apresentação também ler.
export const reduzido = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
