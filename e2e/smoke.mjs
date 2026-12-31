// Smoke test de ponta a ponta: usa a app compilada (vite preview) com TODOS os serviços externos simulados
// (Gemini, Nominatim, OSRM, Open-Meteo, RestCountries, Frankfurter, trivago), por isso não precisa de chave real.
// Correr: npm run build && npm run e2e
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const fx = JSON.parse(readFileSync(new URL('../src/test/fixtures/roma-modulos.json', import.meta.url), 'utf8'))
const PORT = 4179
const ANO = new Date().getFullYear() + 1 // datas futuras: só assim há preços para pedir
const URL_BASE = `http://localhost:${PORT}/Viagens/`
// O Vite corre diretamente (sem «npx» pelo meio), para que o kill no fim o feche mesmo.
const vite = fileURLToPath(new URL('../node_modules/vite/bin/vite.js', import.meta.url))
const server = spawn(process.execPath, [vite, 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' })
const stop = () => server.kill()
process.on('exit', stop)

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(URL_BASE)).ok) return } catch { /* ainda a arrancar */ }
    await new Promise((r) => setTimeout(r, 500))
  }
  throw new Error('vite preview não arrancou')
}

const MODULO = (t) =>
  /Constrói o melhor itinerário/.test(t) ? 'itinerary' : /segundo cérebro da viagem/.test(t) ? 'brain' : /concierge pessoal/.test(t) ? 'concierge'
    : /consultor financeiro/.test(t) ? 'budget' : /turismo de experiência/.test(t) ? 'experiences' : /alojamento/.test(t) ? 'hotels'
      : /mobilidade/.test(t) ? 'transport' : 'overview'

let failed = false
const check = (ok, msg) => { console.log(`${ok ? 'OK  ' : 'FAIL'} ${msg}`); if (!ok) failed = true }

try {
  await waitForServer()
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const page = await ctx.newPage()
  const errs = []
  page.on('pageerror', (e) => errs.push(e.message))
  page.on('console', (m) => m.type() === 'error' && !/tile|Failed to load resource|ERR_/.test(m.text()) && errs.push(m.text()))

  await ctx.route('**/generativelanguage.googleapis.com/**', async (r) => {
    const body = JSON.parse(r.request().postData() || '{}')
    const text = body.contents?.[0]?.parts?.[0]?.text || ''
    const reply = (t, chunks = []) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ candidates: [{ content: { parts: [{ text: t }] }, groundingMetadata: { groundingChunks: chunks } }] }) })
    if (body.tools) { const m = MODULO(text); return reply(`MOD:${m} texto pesquisado`, [{ web: { uri: `https://example.org/${m}`, title: 'fonte' } }]) }
    return reply(JSON.stringify(fx[/MOD:(\w+)/.exec(text)[1]]))
  })
  await ctx.route('**/nominatim.openstreetmap.org/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ lat: '41.9', lon: '12.5', display_name: 'x' }]) }))
  await ctx.route('**/routing.openstreetmap.de/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ code: 'Ok', routes: [{ duration: 780, distance: 950 }] }) }))
  await ctx.route('**/archive-api.open-meteo.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ daily: { time: ['2025-05-15'], temperature_2m_max: [22], temperature_2m_min: [12], precipitation_sum: [0] } }) }))
  await ctx.route('**/api.open-meteo.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ daily: { time: [], temperature_2m_max: [], temperature_2m_min: [], precipitation_sum: [], weather_code: [] } }) }))
  await ctx.route('**/mcp.trivago.com/**', (r) => {
    const nome = JSON.parse(r.request().postData()).params.arguments.query.split(', ')[0]
    const oferta = { advertiser: 'Booking.com', price_per_stay: '1,200€', currency: 'EUR', deal_url: 'https://www.trivago.pt/oferta' }
    return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ result: { structuredContent: { accommodations: [{ accommodation_name: nome, deals: [oferta] }] } } }) })
  })
  await ctx.route('**/restcountries.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }))
  await ctx.route('**/frankfurter.*/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ rates: { USD: 1.1 } }) }))
  await ctx.route('**/tile.openstreetmap.org/**', (r) => r.abort())

  await page.goto(`${URL_BASE}#/definicoes`)
  await page.fill('input[type=password]', 'chave-falsa')
  check(await page.locator('select').first().inputValue() === 'gemini', 'Definições: fornecedor por omissão é o Gemini')

  await page.goto(`${URL_BASE}#/nova`)
  await page.fill('input[placeholder="Roma, Itália"]', 'Roma')
  await page.fill('input[placeholder="Lisboa"]', 'Lisboa')
  await page.locator('input[type=date]').first().fill(`${ANO}-05-01`)
  await page.locator('input[type=date]').nth(1).fill(`${ANO}-05-05`)
  await page.click('text=Criar viagem')
  await page.waitForSelector('h1:has-text("Viagem a Roma")')
  check(true, 'Viagem criada')

  const nav = (t) => page.click(`nav[aria-label="Módulos da viagem"] >> text=${t}`)
  await nav('Planeador')
  await page.click('button:has-text("Gerar")')
  await page.waitForSelector('button:has-text("Regenerar")', { timeout: 30000 })
  check(true, 'Planeador gerado com dados simulados')

  await nav('Hotéis')
  await page.click('button:has-text("Gerar")')
  await page.waitForSelector('button:has-text("Regenerar")', { timeout: 30000 })
  check(await page.locator(`text=${fx.hotels.hoteis[0].nome}`).count() > 0, 'Hotéis: o nome do hotel aparece')
  await page.click('button:has-text("Buscar preços dos")')
  // A tabela aparece logo com o primeiro hotel: espera-se pelo resumo, que só surge depois dos três.
  await page.waitForSelector('text=Preços de 3 de 3 hotéis')
  check(await page.locator('text=Preços que já comparaste').count() > 0, 'Hotéis: os preços reais preenchem a comparação')

  await nav('Dashboard')
  await page.waitForSelector('text=Excel para Power BI')
  check(true, 'Dashboard abre com botões de exportação')

  await page.click('nav[aria-label="Principal"] >> text=Comparar destinos')
  await page.waitForSelector('h1:has-text("Comparar destinos")')
  check(true, 'Página Comparar destinos abre')

  await page.reload()
  await page.click('nav[aria-label="Principal"] >> a:has-text("Viagens")')
  await page.waitForSelector('h2:has-text("Viagem a Roma")', { timeout: 10000 }).catch(() => {})
  check(await page.locator('h2:has-text("Viagem a Roma")').count() > 0, 'Os dados persistem depois de recarregar')

  check(errs.length === 0, `Sem erros na consola${errs.length ? ': ' + errs.join(' | ') : ''}`)
  await browser.close()
} catch (e) {
  console.error(e)
  failed = true
} finally {
  stop()
}
process.exit(failed ? 1 : 0)
