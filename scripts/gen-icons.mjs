// Render public/logo.svg into the PNG icons the manifest + iOS need. Run: node scripts/gen-icons.mjs
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'

const svg = readFileSync('public/logo.svg', 'utf8')
// full-bleed variant (square, no rounded corners) for maskable/apple icons: OS applies its own mask
const square = svg.replace(/<rect([^>]*?)rx="\d+"/, '<rect$1')
const jobs = [
  ['public/pwa-192x192.png', 192, svg, 1],
  ['public/pwa-512x512.png', 512, svg, 1],
  ['public/maskable-512x512.png', 512, square, 0.8], // logo inside the 80% safe zone
  ['public/apple-touch-icon.png', 180, square, 0.92],
  ['public/favicon-48x48.png', 48, svg, 1],
]
const browser = await chromium.launch()
const page = await browser.newPage()
for (const [out, px, src, scale] of jobs) {
  await page.setViewportSize({ width: px, height: px })
  const inner = Math.round(px * scale)
  await page.setContent(`<html><body style="margin:0;background:#dff1dc;display:grid;place-items:center;width:${px}px;height:${px}px">
    <img src="data:image/svg+xml;base64,${Buffer.from(src).toString('base64')}" width="${inner}" height="${inner}"></body></html>`)
  await page.screenshot({ path: out, omitBackground: scale === 1 && src === svg })
  console.log('✓', out)
}
await browser.close()
