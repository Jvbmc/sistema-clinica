// Grava o vídeo e os prints da página de apresentação a partir do app real (npm run midia).
// Precisa do Chrome instalado e do ffmpeg no PATH. Roda só na máquina de quem mantém o projeto, não no CI.
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build, preview } from 'vite'
import { chromium } from 'playwright-core'

const SAIDA = 'public/midia'
const TELA = { width: 1280, height: 800 }
const pausa = (ms) => new Promise((r) => setTimeout(r, ms))

await build({ logLevel: 'warn' })
const servidor = await preview({ preview: { port: 4190, strictPort: true }, logLevel: 'warn' })
const base = 'http://localhost:4190/'
const temp = mkdtempSync(join(tmpdir(), 'midia-'))
mkdirSync(SAIDA, { recursive: true })
const navegador = await chromium.launch({ channel: 'chrome' })
// relógio da página às 10:25 de hoje: manhã de clínica cheia, saudação e esperas plausíveis em qualquer hora da gravação
const manha = new Date(); manha.setHours(10, 25, 0, 0)

try {
  // contexto novo = sessão limpa = dados de exemplo do início
  const ctx = await navegador.newContext({ viewport: TELA, deviceScaleFactor: 2, recordVideo: { dir: temp, size: TELA }, locale: 'pt-BR' })
  await ctx.clock.install({ time: manha })
  const p = await ctx.newPage()
  const prints = []
  const print = async (nome) => { await p.screenshot({ path: join(temp, `${nome}.png`) }); prints.push(nome) }
  const trocar = async (papel) => {
    await p.locator('header button[aria-expanded]').click()
    await pausa(700)
    await p.getByRole('button', { name: papel, exact: true }).click()
    await pausa(1600)
  }
  const digitar = (alvo, texto) => alvo.pressSequentially(texto, { delay: 35 })

  // 1. Recepção marca a chegada do próximo paciente
  await p.goto(base + 'app.html#/agenda')
  await pausa(1800)
  await print('agenda')
  const nome = (await p.locator('.destaque .nome').first().textContent()).trim()
  await p.getByRole('button', { name: 'Marcar chegada' }).first().click()
  await pausa(1400)
  await print('1-chegada')
  await pausa(800)

  // 2. Enfermagem faz a triagem
  await trocar('Enfermagem')
  await p.locator('li', { hasText: nome }).getByRole('button', { name: 'Começar triagem' }).click()
  await pausa(900)
  await digitar(p.getByRole('textbox').first(), 'Febre e dor no peito desde ontem')
  await p.getByRole('button', { name: 'Continuar' }).click()
  await pausa(700)
  const sinais = { 'Pressão (máxima)': '150', 'Pressão (mínima)': '95', 'Batimentos': '118', 'Respiração': '24', 'Temperatura': '39.4', 'Saturação': '91' }
  for (const [rotulo, valor] of Object.entries(sinais)) await digitar(p.getByLabel(rotulo), valor)
  await p.getByRole('button', { name: 'Continuar' }).click()
  await pausa(1600)
  await print('2-triagem')
  await p.getByRole('button', { name: 'Enviar para o médico' }).click()
  await pausa(1400)

  // 3. Médico vê a fila por risco, atende e assina
  await trocar('Médico')
  await pausa(600)
  await print('3-fila')
  await p.locator('main li, main article', { hasText: nome }).getByRole('button', { name: 'Chamar' }).click()
  await pausa(1400)
  await digitar(p.getByLabel(/O que o paciente conta/), 'Febre há 1 dia, tosse com catarro.')
  await digitar(p.getByLabel('Exame físico'), 'Estertores na base direita.')
  await digitar(p.getByLabel(/Conduta/), 'Raio X de tórax. Antibiótico por 7 dias.')
  await digitar(p.getByRole('searchbox'), 'pneumonia')
  await pausa(700)
  await p.getByRole('button', { name: /J18\.9/ }).click()
  await pausa(900)
  await print('4-prontuario')
  await p.getByRole('button', { name: 'Assinar', exact: true }).click()
  await pausa(900)
  await p.getByRole('button', { name: 'Sim, assinar' }).click()
  await pausa(1600)

  // 4. Paciente vê os próprios exames
  await trocar('Paciente')
  await p.getByRole('link', { name: 'Meus exames' }).click()
  await pausa(2000)
  await print('5-portal')

  // 5. Gestor vê os indicadores
  await trocar('Gestor')
  await pausa(1400)
  await print('6-indicadores')
  await pausa(1000)

  const video = await p.video().path()
  await ctx.close()

  // imagem da prévia de link (1200×630)
  const og = await navegador.newContext({ viewport: { width: 1200, height: 630 }, locale: 'pt-BR' })
  await og.clock.install({ time: manha })
  const po = await og.newPage()
  await po.goto(base + 'app.html#/agenda')
  await pausa(1200)
  await po.screenshot({ path: join(SAIDA, 'og.png') })
  await og.close()

  // corta o carregamento inicial; sem áudio; mp4 para Safari, webm para os outros
  const ff = (...args) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' })
  ff('-ss', '1', '-i', video, '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '26', '-preset', 'slow', '-movflags', '+faststart', join(SAIDA, 'fluxo.mp4'))
  ff('-ss', '1', '-i', video, '-an', '-c:v', 'libvpx-vp9', '-crf', '40', '-b:v', '0', join(SAIDA, 'fluxo.webm'))
  ff('-i', join(SAIDA, 'fluxo.mp4'), '-frames:v', '1', '-q:v', '3', join(SAIDA, 'poster.jpg'))
  // prints em WebP (~60% menores que PNG); a agenda também em PNG, para o README
  for (const nome of prints) ff('-i', join(temp, `${nome}.png`), '-c:v', 'libwebp', '-quality', '82', join(SAIDA, `${nome}.webp`))
  copyFileSync(join(temp, 'agenda.png'), join(SAIDA, 'agenda.png'))

  const kb = (f) => Math.round(statSync(join(SAIDA, f)).size / 1024)
  console.log(['agenda.webp', 'og.png', 'fluxo.mp4', 'fluxo.webm', 'poster.jpg'].map((f) => `${f}: ${kb(f)} KB`).join('\n'))
} finally {
  await navegador.close()
  await servidor.close()
  rmSync(temp, { recursive: true, force: true })
}
