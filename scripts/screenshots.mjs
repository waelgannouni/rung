// Takes every main screen at three phone sizes, dark and light. Run: npm run build && npm run preview, then node scripts/screenshots.mjs
import { mkdirSync } from 'node:fs'
import { chromium } from '@playwright/test'

const BASE = process.env.BASE_URL ?? 'http://localhost:4173/'
const only = process.argv[2]
mkdirSync('shots', { recursive: true })
const browser = await chromium.launch()
const overflow = []
let last
process.on('uncaughtException', async (e) => { if (last) console.log(last.url(), await last.locator('body').innerText()); console.log(String(e).slice(0, 200)); process.exit(1) })
for (const [w, h] of [[320, 568], [390, 844], [430, 932]]) for (const theme of ['dark', 'light']) {
  if (only && only !== `${w}-${theme}`) continue
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1.5, hasTouch: true, isMobile: true, timezoneId: 'Africa/Tunis' })
  await ctx.clock.install({ time: new Date('2026-12-17T17:00:00Z') })
  const page = last = await ctx.newPage()
  const at = async (t) => { await page.clock.setSystemTime(new Date(t)); await page.reload(); await page.waitForTimeout(250) }
  const to = async (hash) => { await page.goto(`${BASE}#/${hash}`); await page.waitForTimeout(300) }
  const shot = async (name, fullPage = false) => {
    await page.waitForTimeout(350)
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    if (wide > 0) overflow.push(`${w} ${name} +${wide}`)
    await page.screenshot({ path: `shots/${w}-${theme}-${name}.png`, fullPage })
  }
  const tap = (name, exact = true) => page.getByRole('button', { name, exact }).first().click()
  const tick = async (weight) => {
    const boxes = page.locator('.sets .set-check')
    for (let i = 0; i < await boxes.count(); i++) {
      const f = page.getByLabel('Weight kg', { exact: true })
      if (!i && await f.count()) await f.fill(weight)
      await boxes.nth(i).click()
    }
  }
  await to('more/settings')
  await tap(theme === 'dark' ? 'Dark' : 'Light')
  await shot('settings', true)
  await to('today'); await shot('before-start')
  await to('progress'); await shot('progress-empty', true)
  await at('2026-12-21T17:00:00Z'); await to('today'); await shot('today-week1')
  for (const [day, kg] of [['2027-01-04', '60'], ['2027-01-11', '62.5'], ['2027-01-18', '62.5']]) {
    await at(`${day}T17:00:00Z`); await to('today'); await tap('Start workout')
    if (day === '2027-01-04') await shot('warmup')
    await tap('Next', false)
    if (day === '2027-01-18') {
      await shot('exercise'); await shot('exercise-full', true)
      await page.locator('.lighter button').first().click()
      await page.locator('.sets .set-check').first().click(); await shot('resting')
      await page.clock.fastForward(200_000); await shot('rest-over')
      await tap('All exercises'); await shot('list'); await tap('Close')
      await tap('This hurts'); await shot('hurts'); await tap('Close')
      await tap('Swap'); await shot('swap'); await tap('Close')
    }
    await tick(kg)
    if (day !== '2027-01-04') { await tap('Next', false); await tick('30') }
    await tap('All exercises'); await tap('Finish')
    if (day === '2027-01-18') await shot('wrap-up')
    await tap('Finish workout'); await shot(`done-${day}`)
  }
  await to('today'); await shot('today-done')
  for (const [d, v] of [['2027-01-19', 82.4], ['2027-01-20', 81.9], ['2027-01-22', 82.1], ['2027-01-24', 81.5], ['2027-01-26', 81.2]]) {
    await at(`${d}T09:00:00Z`); await to('progress'); await tap('Log body weight'); await page.getByLabel('Today kg').fill(String(v))
  }
  await tap('Close body weight'); await shot('progress', true)
  await to('progress/smith-squat'); await shot('history', true)
  await to('week'); await shot('week')
  await to('today'); await shot('today-easy-week', true)
  await to('week/2027-01-11'); await shot('week-past')
  await to('day/2027-01-11'); await shot('day-past', true)
  await at('2027-01-27T17:00:00Z'); await to('today'); await tap('Start workout'); await tap('Next', false); await shot('skill')
  await tap('Start hold timer'); await page.clock.fastForward(17_000); await shot('hold'); await tap('Stop, log it')
  await tap('All exercises'); await tap('Finish'); await tap('Finish workout')
  await at('2027-01-29T17:00:00Z'); await to('today'); await shot('friday'); await tap('Start workout'); await tap('Next', false); await tick('16')
  await tap('All exercises'); await tap('Finish'); await tap('Finish workout'); await shot('friday-done')
  await at('2027-01-30T09:00:00Z'); await to('today'); await shot('saturday', true)
  const no = page.getByRole('button', { name: 'No', exact: true })
  await no.nth(0).click(); await page.getByRole('button', { name: 'Yes', exact: true }).nth(1).click(); await shot('saturday-pain', true)
  for (const p of ['more', 'more/warmup', 'more/muscles', 'more/shin', 'more/run', 'more/rules', 'more/data']) { await to(p); await shot(p.replace('/', '-'), true) }
  await ctx.close()
  console.log(w, theme, 'ok')
}
await browser.close()
console.log(overflow.length ? overflow : 'no sideways scroll')
