import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import '@fontsource/atkinson-hyperlegible-next/400.css'
import '@fontsource/atkinson-hyperlegible-next/700.css'
import './tokens.css'
import './estilo.css'
import { prefereReduzir, vigiarFoco } from './movimento'

document.documentElement.classList.toggle('reduzir', prefereReduzir())
vigiarFoco()

// Só no site publicado: em desenvolvimento o cache atrapalharia o recarregamento.
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
