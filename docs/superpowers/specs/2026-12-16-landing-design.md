# Parte 3: página de apresentação (landing) — design

## Intenção
O link do projeto é de portfólio: quem abre é recrutador ou desenvolvedor. Hoje o link cai direto na agenda da
recepção, sem contexto ("fica muito confuso"). A página nova explica em ~30 s o que é o sistema, como experimentar a
simulação, mostra o fluxo com um vídeo curto do próprio sistema e prints, e apresenta o backend de verdade como
tecnologia. Sucesso: a pessoa entende o projeto sem entrar no app e, se quiser, entra sabendo o que fazer.

## Metas
- Página de entrada no endereço principal (`/sistema-clinica/`), app em `/sistema-clinica/app.html`.
- Conteúdo (ordem): topo com frase, "Entrar na simulação" e "Ver o código" (GitHub) + print grande da agenda;
  "Como experimentar" em 3 passos + aviso "Nada é salvo: os dados ficam só nesta aba e somem ao fechá-la";
  "Um paciente, cinco papéis" com o vídeo e um print por etapa (chegada → triagem → fila por risco → prontuário
  assinado → portal → indicadores); "Por baixo: o backend de verdade" (Postgres/Supabase, RLS por papel, auditoria de
  leitura do prontuário, atendimento assinado imutável, hora do servidor na assinatura, 78 testes pgTAP + 71 Vitest no
  CI, e por que o site usa simulação); "Decisões de design" (acessível para idosos, fonte legível, movimento com
  propósito, "Reduzir movimento"); rodapé com aviso de dados fictícios e risco não ser dispositivo médico.
- Vídeo ~30 s, sem som, autoplay mudo em loop, com controles e pôster; gravado do app real.
- Prints e vídeo gerados por um script reprodutível: `npm run midia`.
- README atualizado (sem "barra no topo"; aponta para a página e o app); `docs/demo.gif` removido.

## Não-metas
- Vídeo narrado ou com você aparecendo; vídeo montado (Remotion).
- Inglês / outro idioma. Modo escuro. Formulário de contato. Analytics.
- Mudar o app além do necessário (endereço, links de volta).

## Anti-metas
- Página pesada: não carrega o JS do app (React/simulação). Só HTML + CSS (+ JS mínimo, se algum).
- Prints/vídeo que não sejam o sistema real.
- Link antigo quebrado: quem tem `.../#/agenda` (ou qualquer `#/...`) tem de chegar ao app.

## Restrições
- GitHub Pages, base relativa `./`, HashRouter no app (sem configurar 404).
- Mesma identidade do app: paleta sálvia e creme, Atkinson Hyperlegible Next, raios 20/12px, 19px base, regras de
  movimento (ease-out forte, ≤300 ms, reduzir movimento respeitado, hover só com ponteiro fino).
- Acessível: contraste, textos alternativos nos prints, vídeo com descrição em texto (as etapas ao lado) e pausável,
  `prefers-reduced-motion` → vídeo não toca sozinho.
- Português, voz simples e direta.

## Abordagens
1. **Página onde fica** — escolhida: **HTML separado** (Vite multi-página: `index.html` = landing,
   `app.html` = app). Leve, prévia de link boa (título, descrição, imagem `og:image`), mesma identidade via CSS
   compartilhado. Rejeitada: tela `#/` dentro do app (carrega o app inteiro, prévia pobre).
2. **Vídeo e prints** — escolhida: **script que grava o app real** (navegador automatizado percorre o fluxo, grava
   vídeo e tira prints na mesma passada; legendas como texto da página). Rejeitada: Remotion (ferramenta nova grande,
   resultado deixa de ser o sistema rodando).

## Como (decidido)
- `index.html` (landing) e `app.html` (app) como entradas do Vite (`build.rollupOptions.input`).
- Redirecionamento do link antigo: script inline mínimo no `index.html` — se `location.hash` começa com `#/`,
  `location.replace('app.html' + location.hash)`.
- "Entrar na simulação" → `app.html#/agenda` (Recepção). O app ganha um link discreto de volta para a apresentação
  (no menu do usuário: "Sobre este projeto").
- Mídia em `public/midia/` (commitada): `agenda.png`, um print por etapa, `fluxo.webm` + `fluxo.mp4` (H.264, para
  Safari), `poster.jpg`, `og.png` (1200×630). Prints em 2× para nitidez, servidos com `width/height` e `loading="lazy"`
  (menos o do topo).
- Script `scripts/midia.mjs` (`npm run midia`): faz build, sobe `vite preview`, abre o app com navegador
  automatizado (gravação de vídeo nativa), limpa a sessão, roda o fluxo com pausas legíveis, salva prints, converte o
  vídeo com ffmpeg (instalado na máquina) e encerra o servidor. Roda só na máquina do autor, não no CI.
- PWA: `manifest.webmanifest` `start_url` passa a `./app.html`; cores do manifest/`theme-color` atualizadas para a
  paleta nova; no `sw.js`, o fallback offline de navegação usa a própria página pedida (não `./`), e o nome do cache
  sobe para `clinica-v2`.

## Respostas da revisão (decisões do autor, marcadas como tal)
- **Dados do fluxo** (já existia): a simulação começa sempre dos mesmos pacientes, com datas relativas ao dia de hoje.
  O script limpa a sessão, troca de papel pelo menu do usuário (como uma pessoa faria) e segue um paciente fixo.
  Decisão do autor: as datas nos prints mudam conforme o dia da gravação; sem relógio fixo nem mudança no app.
  Só regravar quando o visual mudar.
- **Service worker** (decisão do autor): a landing não registra o service worker. O do app continua de rede primeiro
  para páginas, então quem tem o PWA antigo recebe a landing nova quando online; `clinica-v2` apaga o cache antigo.
- **Redirecionamento** (decisão do autor): só hash que começa com `#/` (inclusive `#/` sozinho) vai para o app; âncoras
  da própria página (`#como-experimentar`) não.
- **Endereços** (já existia): site `https://jvbmc.github.io/sistema-clinica/`, código
  `https://github.com/Jvbmc/sistema-clinica`; `og:image` com o endereço absoluto.
- **Números de teste** (decisão do autor): texto fixo, conferido ao construir (hoje 78 pgTAP, 71 Vitest).
- **Navegador do script** (decisão do autor): `playwright-core` como dependência de desenvolvimento, usando o Chrome ou
  o Edge já instalados (sem baixar navegador); ffmpeg da máquina.

## Fica para quem constrói
- Texto final de cada seção (curto, direto, sem jargão de marketing).
- Layout exato (grade, quebras no celular), desde que siga a identidade e caiba em 375px.
- Duração e pausas do vídeo (alvo ~30 s), etapas exatas mostradas.
- Qual pacote de navegador automatizado usar (preferir não baixar navegador novo se já houver um na máquina).
