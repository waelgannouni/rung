import { createServer, type Server } from 'node:http'
import { readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { expect, test, type BrowserContext, type Page } from '@playwright/test'

/** Week 3 Monday, 18:00 in Tunis. */
const WEEK3_MON = '2027-01-04T17:00:00Z'

const errors: string[] = []
async function open(context: BrowserContext, time: string, hash = '') {
  await context.clock.install({ time: new Date(time) })
  return reopen(context, hash)
}
async function reopen(context: BrowserContext, hash = '') {
  const page = await context.newPage()
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(`./${hash}`)
  await expect(page.locator('main')).toBeVisible()
  return page
}
test.beforeEach(() => { errors.length = 0 })
test.afterEach(() => { expect(errors).toEqual([]) })

const noSideScroll = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
const next = (page: Page) => page.getByRole('button', { name: 'Next' }).click()
const count = (page: Page) => page.locator('.w-count')

async function tickAll(page: Page, weight = '40') {
  const boxes = page.locator('.sets .set-check')
  for (let i = 0; i < await boxes.count(); i++) {
    const field = page.getByLabel('Weight kg', { exact: true })
    if (i === 0 && await field.count()) { await field.fill(weight); await field.press('Enter') }
    await boxes.nth(i).click()
    await expect(boxes.nth(i)).toHaveAttribute('aria-checked', 'true')
  }
}

test('a full Monday can be completed and shows up in Progress', async ({ context }) => {
  const page = await open(context, WEEK3_MON)
  await page.getByRole('button', { name: 'Start workout' }).click()
  for (const box of await page.locator('.checks [role=checkbox]').all()) await box.click()
  await next(page)
  for (let i = 1; i <= 8; i++) {
    await expect(count(page)).toHaveText(`Exercise ${i} of 8`)
    await tickAll(page)
    await noSideScroll(page)
    await next(page)
  }
  await expect(page.getByRole('heading', { name: 'All sets done' })).toBeVisible()
  await page.getByRole('button', { name: 'Finish workout' }).click()
  await expect(page.getByRole('heading', { name: 'Workout done' })).toBeVisible()
  await page.getByRole('button', { name: '4', exact: true }).click()
  await page.getByRole('button', { name: 'Done', exact: true }).click()
  await expect(page.getByText('Done for today')).toBeVisible()
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Progress' }).click()
  await expect(page.getByRole('button', { name: /Smith machine squat/ })).toContainText('40 kg x 6')
  await page.getByRole('button', { name: /Smith machine squat/ }).click()
  await expect(page.getByText('40 kg x 6, 6, 6')).toBeVisible()
})

test('closing mid-workout resumes exactly, with the timer still right', async ({ context }) => {
  let page = await open(context, WEEK3_MON)
  await page.getByRole('button', { name: 'Start workout' }).click()
  await next(page)
  await page.getByLabel('Weight kg', { exact: true }).fill('62,5')
  await page.locator('.sets .set-check').first().click()
  await expect(page.locator('.rest-n')).toHaveText('2:30')
  await page.close()

  await context.clock.fastForward(60_000)
  page = await reopen(context)
  await page.getByRole('button', { name: /Resume/ }).click()
  await expect(count(page)).toHaveText('Exercise 1 of 8')
  await expect(page.locator('.set').first()).toContainText('62.5')
  await expect(page.locator('.set').nth(1)).toContainText('62.5')
  await expect(page.locator('.rest-n')).toHaveText(/^1:(2[4-9]|30)$/)

  // Background: the page stays open but time jumps.
  await context.clock.fastForward(40_000)
  await expect(page.locator('.rest-n')).toHaveText(/^0:(4[0-9]|50)$/)
  await page.getByRole('button', { name: '15 seconds more' }).click()
  await expect(page.locator('.rest-n')).toHaveText(/^(1:0[0-5]|0:5\d)$/)
  await page.close()

  await context.clock.fastForward(5 * 60_000)
  page = await reopen(context)
  await page.getByRole('button', { name: /Resume/ }).click()
  await expect(page.getByText('Rest finished')).toBeVisible()
  await expect(page.locator('.rest')).toContainText(/[34] min ago/)
})

test('going back, jumping, swapping and undo keep completed sets', async ({ context }) => {
  const page = await open(context, WEEK3_MON)
  await page.getByRole('button', { name: 'Start workout' }).click()
  await next(page)
  await tickAll(page)
  await next(page)
  await page.getByLabel('Weight kg', { exact: true }).fill('30')
  await page.locator('.sets .set-check').first().click()
  await page.getByRole('button', { name: 'Previous' }).click()
  await expect(page.locator('.sets [aria-checked=true]')).toHaveCount(3)
  await page.getByRole('button', { name: 'All exercises' }).click()
  await page.getByRole('button', { name: /Hanging leg raises/ }).first().click()
  await expect(count(page)).toHaveText('Exercise 7 of 8')
  await page.getByRole('button', { name: 'All exercises' }).click()
  await page.getByRole('button', { name: /^Leg curls/ }).click()
  await expect(page.locator('.sets [aria-checked=true]')).toHaveCount(1)

  await page.getByRole('button', { name: 'Swap', exact: true }).click()
  await page.getByRole('button', { name: /Smith machine RDL/ }).click()
  await expect(page.getByRole('heading', { name: 'Smith machine RDL' })).toBeVisible()
  await expect(page.locator('.set')).toHaveCount(2)
  await page.getByRole('button', { name: 'Previous' }).click()
  await expect(page.locator('.sets [aria-checked=true]')).toHaveCount(1)
  await page.getByRole('button', { name: /Undo/ }).first().click()
  await expect(count(page)).toHaveText('Exercise 2 of 8')
  await expect(page.getByRole('heading', { name: 'Leg curls' })).toBeVisible()

  await page.getByRole('button', { name: 'This hurts' }).click()
  await page.getByRole('button', { name: 'Knee' }).click()
  await page.getByRole('button', { name: 'Save and stop' }).click()
  await page.getByRole('button', { name: 'Skip it' }).click()
  await page.getByRole('button', { name: 'Previous' }).click()
  await expect(page.getByText('Stopped, it hurt: knee')).toBeVisible()
  await expect(page.locator('.sets [aria-checked=true]')).toHaveCount(1)
})

test('a set needs a weight, and warm-up sets stay apart', async ({ context }) => {
  const page = await open(context, WEEK3_MON)
  await page.getByRole('button', { name: 'Start workout' }).click()
  await next(page)
  await page.locator('.sets .set-check').first().click()
  await expect(page.getByText('Add a weight first.')).toBeVisible()
  await page.getByLabel('Weight kg', { exact: true }).fill('60')
  await expect(page.locator('.lighter')).toContainText('15 kg')
  await expect(page.locator('.lighter')).toContainText('45 kg')
  await page.locator('.lighter button').first().click()
  await page.getByRole('button', { name: 'More weight' }).click()
  await expect(page.getByLabel('Weight kg', { exact: true })).toHaveValue('62.5')
  await page.getByRole('button', { name: 'All exercises' }).click()
  await expect(page.getByRole('button', { name: /^Smith machine squat/ })).toContainText('0 of 3 sets')
})

test('the hold timer logs seconds', async ({ context }) => {
  const page = await open(context, '2027-01-06T17:00:00Z')
  await page.getByRole('button', { name: 'Start workout' }).click()
  await next(page)
  await page.getByRole('button', { name: 'Start hold timer' }).click()
  await expect(page.getByText('Get ready')).toBeVisible()
  await context.clock.fastForward(36_000)
  await page.getByRole('button', { name: /Stop, log it/ }).click()
  await expect(page.locator('.set').first()).toContainText(/3[0-4] s/)
  await expect(page.locator('.sets [aria-checked=true]')).toHaveCount(1)
})

test('set counts follow the program week', async ({ context }) => {
  const page = await open(context, '2026-12-23T17:00:00Z')
  const sets = () => page.locator('.brief b').allTextContents().then((t) => t.map((x) => Number(x[0])))
  expect(await sets()).toEqual([2, 2, 2, 2, 2, 2])
  await page.clock.setSystemTime(new Date('2026-12-30T17:00:00Z')); await page.reload()
  await expect(page.locator('.hero-day')).toContainText('Week 2')
  expect(await sets()).toEqual([3, 3, 2, 3, 2, 3])
  await page.clock.setSystemTime(new Date('2027-01-06T17:00:00Z')); await page.reload()
  await expect(page.locator('.hero-day')).toContainText('Week 3')
  expect(await sets()).toEqual([4, 3, 2, 3, 2, 3])
  await page.clock.setSystemTime(new Date('2027-01-27T17:00:00Z')); await page.reload()
  await page.getByRole('button', { name: 'Easier week' }).click()
  expect(await sets()).toEqual([3, 2, 1, 2, 1, 2])
})

test('before the start: countdown and previews. Past weeks can be logged', async ({ context }) => {
  const page = await open(context, '2026-12-17T17:00:00Z')
  await expect(page.getByRole('heading', { name: '4 days to go' })).toBeVisible()
  await page.getByRole('button', { name: /Friday/ }).click()
  await expect(page.getByText('Dumbbell push press')).toBeVisible()
  await page.clock.setSystemTime(new Date(WEEK3_MON))
  await page.goto('./#/week'); await page.reload()
  await page.getByRole('button', { name: 'Week before' }).click()
  await expect(page.getByRole('heading', { name: 'Week 2' })).toBeVisible()
  await page.getByRole('button', { name: /Thursday/ }).click()
  await page.getByRole('button', { name: /Log it as done/ }).click()
  await tickAll(page, '12')
  await expect(page.locator('.rest')).toHaveCount(0)
  await page.getByRole('button', { name: 'All exercises' }).click()
  await page.getByRole('button', { name: 'Finish', exact: true }).click()
  await page.getByRole('button', { name: 'Finish workout' }).click()
  await page.goto('./#/week/2026-12-28')
  await expect(page.getByRole('button', { name: /Thursday/ })).toContainText('Partly done')
})

test('export, reset and import bring everything back', async ({ context }) => {
  const page = await open(context, WEEK3_MON)
  await page.getByRole('button', { name: 'Start workout' }).click()
  await next(page)
  await tickAll(page, '55')
  await page.getByRole('button', { name: 'All exercises' }).click()
  await page.getByRole('button', { name: 'Finish', exact: true }).click()
  await page.getByRole('button', { name: 'Finish workout' }).click()
  await page.goto('./#/more/data')
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export backup' }).click()])
  const path = await file.path()
  await page.getByRole('button', { name: 'Reset all data' }).click()
  const confirm = page.getByRole('button', { name: 'Reset', exact: true })
  await expect(confirm).toBeDisabled()
  await page.getByLabel('Type RESET to confirm').fill('RESET')
  await confirm.click()
  await page.goto('./#/progress')
  await expect(page.getByText('No sessions yet')).toBeVisible()
  await page.goto('./#/more/data')
  await expect(page.getByText('Before reset')).toBeVisible()
  await page.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') })
  await expect(page.getByText('This is not a Rung backup.')).toBeVisible()
  await page.locator('input[type=file]').setInputFiles(path)
  await page.getByRole('button', { name: 'Replace' }).click()
  await page.goto('./#/progress')
  await expect(page.getByRole('button', { name: /Smith machine squat/ })).toContainText('55 kg')
  await page.reload()
  await expect(page.getByRole('button', { name: /Smith machine squat/ })).toContainText('55 kg')
})

test('shin pain advises not playing and running stays locked', async ({ context }) => {
  const page = await open(context, '2027-01-09T09:00:00Z')
  const ask = (name: string) => page.getByRole('group', { name })
  await expect(ask('How did the day go?').getByRole('button', { name: 'Played' })).toHaveCount(0)
  await expect(ask('Hop a few times')).toHaveCount(0)
  await ask('Pain when walking?').getByRole('button', { name: 'No' }).click()
  await ask('Pain when pressing on the bone?').getByRole('button', { name: 'Yes' }).click()
  await expect(page.getByText('Better not to play today')).toBeVisible()
  await expect(ask('Hop a few times')).toHaveCount(0)
  await page.goto('./#/more/run')
  await expect(page.getByText('Running is locked')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Unlock running' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Start run' })).toHaveCount(0)
  await page.goto('./#/today')
  await page.getByRole('button', { name: 'Check again' }).click()
  for (const q of ['Pain when walking?', 'Pain when pressing on the bone?', 'Hop a few times']) await ask(q).getByRole('button', { name: 'No' }).click()
  await expect(page.getByText('No pain reported today')).toBeVisible()
  await expect(page.getByText('Stop if pain starts.')).toBeVisible()
})

test('running unlocks only after three checks, and times intervals', async ({ context }) => {
  const page = await open(context, '2027-01-05T09:00:00Z', '#/more/run')
  const unlock = page.getByRole('button', { name: 'Unlock running' })
  await expect(unlock).toBeDisabled()
  for (const c of await page.locator('.checks [role=checkbox]').all()) await c.click()
  await unlock.click()
  await page.getByRole('button', { name: 'Start run' }).click()
  await expect(page.locator('.run-kind')).toHaveText('Walk')
  await context.clock.fastForward(5 * 60_000 + 10_000)
  await expect(page.locator('.run-kind')).toHaveText('Jog')
  await page.getByRole('button', { name: 'End run' }).click()
  await page.getByRole('button', { name: 'Yes, pain' }).click()
  await expect(page.getByText('Running is locked')).toBeVisible()
})

test('a version 1 database keeps its data after the update', async ({ context, baseURL }) => {
  await context.clock.install({ time: new Date(WEEK3_MON) })
  const page = await context.newPage()
  await page.goto(`${baseURL}icon.svg`)
  await page.evaluate(() => new Promise<void>((ok) => {
    const r = indexedDB.open('rung', 1)
    r.onupgradeneeded = () => {
      r.result.createObjectStore('sessions', { keyPath: 'id' })
      r.result.createObjectStore('days', { keyPath: 'date' })
      r.result.createObjectStore('kv')
    }
    r.onsuccess = () => {
      const tx = r.result.transaction('days', 'readwrite')
      tx.objectStore('days').put({ date: '2027-01-04', rode: true, bodyWeight: 81.5 })
      tx.oncomplete = () => { r.result.close(); ok() }
    }
  }))
  await page.goto('./#/progress')
  await expect(page.getByText('81.5 kg')).toBeVisible()
  await page.goto('./#/more/data')
  await expect(page.getByText('Before app update')).toBeVisible()
})

test.describe('service worker', () => {
  let server: Server
  let version = ''
  let url = ''
  const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' }
  test.beforeAll(async () => {
    server = createServer((req, res) => {
      const path = new URL(req.url!, 'http://x').pathname.replace(/^\/rung\//, '') || 'index.html'
      try {
        let body: Buffer | string = readFileSync(join('dist', path))
        if (path === 'sw.js') body = String(body).replace(/VERSION = '(\w+)'/, `VERSION = '$1${version}'`)
        if (path === 'index.html') body = String(body).replace('<title>Rung', `<title>Rung${version}`)
        res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'text/plain' }).end(body)
      } catch { res.writeHead(404).end() }
    })
    await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok))
    url = `http://127.0.0.1:${(server.address() as { port: number }).port}/rung/`
  })
  test.afterAll(() => server.close())

  test('works offline after one visit, then updates on request with data kept', async ({ context, browserName }) => {
    test.skip(browserName !== 'chromium', 'offline emulation is only reliable in Chromium')
    version = ''
    const page = await context.newPage()
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.goto(url)
    await page.evaluate(() => navigator.serviceWorker.ready.then((r) => new Promise<void>((ok) => {
      const look = () => (r.active?.state === 'activated' ? ok() : setTimeout(look, 50)); look()
    })))
    await context.setOffline(true)
    await page.goto(`${url}#/day/2027-01-04`)
    await page.reload()
    await page.getByRole('button', { name: 'Start it now' }).click()
    await next(page)
    await tickAll(page, '50')
    expect(await page.evaluate(() => document.fonts.ready.then(() => document.fonts.check("16px 'Archivo Variable'")))).toBe(true)
    await page.reload()
    await expect(page.locator('.sets [aria-checked=true]')).toHaveCount(3)
    await context.setOffline(false)

    // A new version is found during the workout: nothing reloads and no button covers the sets.
    version = 'b'
    await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r!.update()))
    await page.waitForFunction(() => navigator.serviceWorker.getRegistration().then((r) => !!r?.waiting))
    await expect(page).toHaveTitle('Rung')
    await expect(page.getByText('Update ready')).toHaveCount(0)
    await page.getByRole('button', { name: 'All exercises' }).click()
    await page.getByRole('button', { name: 'Finish', exact: true }).click()
    await page.getByRole('button', { name: 'Finish workout' }).click()
    await page.getByRole('button', { name: 'Done', exact: true }).click()
    await page.getByRole('button', { name: /Update ready/ }).click()
    await expect(page).toHaveTitle('Rungb')
    await page.goto(`${url}#/progress`)
    await expect(page.getByRole('button', { name: /Smith machine squat/ })).toContainText('50 kg')
  })
})

test('a changed weight carries on to the later sets, and an empty workout can be discarded', async ({ context }) => {
  const page = await open(context, WEEK3_MON)
  await page.getByRole('button', { name: 'Start workout' }).click()
  await next(page)
  await page.getByLabel('Weight kg', { exact: true }).fill('70')
  await expect(page.locator('.set').nth(2)).toContainText('70')
  await page.locator('.sets .set-check').first().click()
  await page.getByLabel('Weight kg', { exact: true }).fill('65')
  await expect(page.locator('.set').nth(0)).toContainText('70')
  await expect(page.locator('.set').nth(2)).toContainText('65')
  await page.locator('.sets .set-check').first().click()
  await page.getByRole('button', { name: 'All exercises' }).click()
  await page.getByRole('button', { name: 'Finish', exact: true }).click()
  await page.getByRole('button', { name: 'Discard' }).click()
  await expect(page.getByRole('button', { name: 'Start workout' })).toBeVisible()
})

test('a tap is kept even when the app closes right after it', async ({ context }) => {
  const page = await open(context, WEEK3_MON)
  await page.getByRole('button', { name: 'Start workout' }).click()
  await next(page)
  await page.getByLabel('Weight kg', { exact: true }).fill('60')
  for (let i = 0; i < 15; i++) {
    const box = page.locator('.sets .set-check').first()
    const before = await box.getAttribute('aria-checked')
    // Tap and reload inside the same task: the hardest case.
    await Promise.all([
      page.waitForEvent('load'),
      page.evaluate(() => { document.querySelector<HTMLElement>('.sets .set-check')!.click(); location.reload() }).catch(() => {}),
    ])
    await expect(box).toHaveAttribute('aria-checked', before === 'true' ? 'false' : 'true')
  }
})
