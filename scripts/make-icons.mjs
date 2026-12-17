// Renders public/icon.svg to the PNG sizes phones ask for. Run: npm run icons
import { readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const svg = readFileSync('public/icon.svg', 'utf8')
const square = svg.replace(' rx="112"', '')
// Maskable icons can be cropped to a circle, so the mark shrinks into the safe zone.
const maskable = square.replace('<g>', '<g transform="translate(256 256) scale(.8) translate(-256 -256)">')

const browser = await chromium.launch()
for (const [file, size, source] of [
  ['apple-touch-icon.png', 180, square], ['icon-192.png', 192, svg], ['icon-512.png', 512, svg], ['icon-maskable-512.png', 512, maskable],
]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  await page.setContent(`<style>body{margin:0}svg{display:block;width:100vw;height:100vh}</style>${source}`)
  await page.screenshot({ path: `public/${file}`, omitBackground: true })
  await page.close()
}
await browser.close()
