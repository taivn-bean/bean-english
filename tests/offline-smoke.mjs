// Offline smoke test: node tests/offline-smoke.mjs [baseUrl]  (run `pnpm build && pnpm preview` first)
import { chromium } from 'playwright'

const base = process.argv[2] ?? 'http://localhost:4173'
const outDir = process.env.SHOTS ?? (await import('node:os')).tmpdir() // screenshots never land in the repo
const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
// Feature tours would cover the page on first visit: mark them all as seen (before the app's first load).
await ctx.addInitScript(() => {
  if (localStorage.getItem('bean-settings')) return
  const toursSeen = ['home-v2', 'category', 'topic', 'dialogue', 'cards', 'deck', 'study', 'progress', 'avatar', 'settings', 'onboarding']
  localStorage.setItem('bean-settings', JSON.stringify({ state: { toursSeen, activeProfileId: 1 }, version: 1 }))
})
const page = await ctx.newPage()
// The new-sticker popup can show up whenever a milestone is reached: just dismiss it.
await page.addLocatorHandler(page.locator('[aria-labelledby=sticker-title]'), (d) => d.getByRole('button').click())
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))

const check = (name, ok) => console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`)

// AA-02: an existing user on DB v3 (Dexie v3 = IndexedDB v30): 2 child profiles without learner fields,
// progress, a card and activity. Seeded from a static file of the same origin, before the app ever runs.
await page.goto(`${base}/manifest.webmanifest`)
await page.evaluate(
  () =>
    new Promise((resolve, reject) => {
      const req = indexedDB.open('bean-english', 30)
      req.onupgradeneeded = () => {
        const db = req.result
        const store = (name, keyPath, indexes, auto = false) => {
          const s = db.createObjectStore(name, { keyPath, autoIncrement: auto })
          for (const [n, k] of indexes) s.createIndex(n, k)
          return s
        }
        const profiles = store('profiles', 'id', [['createdAt', 'createdAt']], true)
        const progress = store('progress', ['profileId', 'phraseId'], [['profileId', 'profileId'], ['[profileId+topicId]', ['profileId', 'topicId']]])
        store('favorites', ['profileId', 'phraseId'], [['profileId', 'profileId'], ['createdAt', 'createdAt']])
        const activity = store('activity', ['profileId', 'day'], [['profileId', 'profileId']])
        const cards = store('cards', ['profileId', 'wordId'], [['profileId', 'profileId'], ['[profileId+deckId]', ['profileId', 'deckId']], ['[profileId+due]', ['profileId', 'due']]])
        profiles.add({ id: 1, name: 'Bi', color: '#7cc576', createdAt: 1, ageBand: '3-5' })
        profiles.add({ id: 2, name: 'Na', color: '#f2a65a', createdAt: 2, ageBand: '5-7' })
        progress.add({ profileId: 1, phraseId: 'bedtime-001', topicId: 'bedtime', parentLearned: true, childSaid: false, updatedAt: 1 })
        progress.add({ profileId: 2, phraseId: 'mealtime-001', topicId: 'mealtime', parentLearned: true, childSaid: true, updatedAt: 1 })
        cards.add({ profileId: 1, wordId: 'v-animals-001', deckId: 'v-animals', box: 2, due: '2099-01-01', reviews: 3, lapses: 0, updatedAt: 1 })
        activity.add({ profileId: 1, day: '2026-01-01', count: 4 })
      }
      req.onsuccess = () => (req.result.close(), resolve())
      req.onerror = () => reject(req.error)
    }),
)

await page.goto(base)
await page.evaluate(() => navigator.serviceWorker.ready)
// wait until the SW controls the page and precache is complete
await page.reload()
await page.waitForFunction(() => !!navigator.serviceWorker.controller)
// choose offline packs: download every topic's audio, wait until all packs are cached
await page.goto(`${base}/offline`)
await page.getByRole('button', { name: /Tải tất cả/ }).click()
const packState = () =>
  page.evaluate(async () => {
    const index = await (await fetch('/content/index.json')).json()
    const keys = new Set((await (await caches.open('bean-audio-v1')).keys()).map((r) => new URL(r.url).pathname))
    const need = new Set(index.topics.flatMap((t) => t.packs))
    return { need: need.size, have: [...need].filter((u) => keys.has(u)).length }
  })
let packs = await packState()
for (let i = 0; i < 120 && packs.have < packs.need; i++) {
  await page.waitForTimeout(1000)
  packs = await packState()
}
check(`offline packs downloaded (user-selected) ${packs.have}/${packs.need}`, packs.have === packs.need && packs.need > 0)
await page.goto(base)
await page.locator('a[href^="/category/"]').first().waitFor()
const categoryHrefs = await page.locator('a[href^="/category/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')))
check(`home renders online (${categoryHrefs.length} categories)`, categoryHrefs.length === 6)
// seeded progress on bedtime-001 → "continue" card opens bedtime
check('home "continue" card → last studied topic', (await page.locator('[data-tour=home-continue]').getAttribute('href')) === '/topics/bedtime')
check('existing user not sent to onboarding', !page.url().includes('/onboarding'))
const migrated = await page.evaluate(
  () =>
    new Promise((resolve) => {
      const req = indexedDB.open('bean-english')
      req.onsuccess = async () => {
        const db = req.result
        const all = (name) => new Promise((r) => (db.transaction(name).objectStore(name).getAll().onsuccess = (e) => r(e.target.result)))
        const [profiles, progress, cards, activity] = await Promise.all(['profiles', 'progress', 'cards', 'activity'].map(all))
        resolve({ version: db.version, profiles, progress: progress.length, cards: cards.length, activity: activity.length })
        db.close()
      }
    }),
)
check(
  `DB v3 → v4 keeps data, profiles become kids/A1/parenting (${JSON.stringify({ ...migrated, profiles: migrated.profiles.map((p) => [p.name, p.group, p.level, p.goals?.join(), p.ageBand]) })})`,
  migrated.version === 40 &&
    migrated.profiles.length === 2 &&
    migrated.profiles.every((p) => p.group === 'kids' && p.level === 'A1' && p.goals?.join() === 'parenting' && !p.onboarding) &&
    migrated.profiles[1].ageBand === '5-7' &&
    migrated.progress === 2 && migrated.cards === 1 && migrated.activity === 1,
)
const kidsTopics = await page.locator('a[href^="/topics/cp-"], a[href^="/category/cp-"]').count()
check(`kids profile sees no common-phrases topics/categories (${kidsTopics})`, kidsTopics === 0)
await page.screenshot({ path: `${outDir}/home.png` })
// every topic is 2 taps away: home → category → topic
await page.locator('a[href="/category/daily"]').click()
await page.locator('[data-tour=category-topic]').waitFor()
await page.locator('[data-tour=home-continue]').waitFor({ state: 'detached' })
const dailyRows = await page.locator('main a[href^="/topics/"]').count()
check(`category page lists its topics (${dailyRows})`, dailyRows === 10 && (await page.locator('main a[href^="/topics/"] [lang=en]').count()) === dailyRows)
await page.getByRole('link', { name: 'Đang học' }).click()
await page.waitForURL(/filter=started/)
await page.waitForFunction(() => document.querySelectorAll('main a[href^="/topics/"]').length < 10, null, { timeout: 3000 }).catch(() => {})
const startedRows = await page.locator('main a[href^="/topics/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')))
check(`category filter "Đang học" (${startedRows.join()})`, startedRows.join() === '/topics/bedtime')

// Word pictures (per-deck sticker packs, not precached): <img> on the word list, the card front and in the game.
// A = seen online, B = downloaded for offline, C = never seen (offline → emoji fallback).
const stickerDecks = await page.evaluate(async () => {
  const index = await (await fetch('/content/index.json')).json()
  const decks = await Promise.all(
    index.decks
      .filter((d) => d.packs.some((u) => u.startsWith('/sticker-packs/')))
      .map(async (d) => {
        const deck = await (await fetch(`/content/vocab/${d.id}.json`)).json()
        const noPic = deck.words.find((w) => w.emoji && !deck.stickers.index[w.id] && w.ages.includes('3-5'))
        return { id: d.id, pics: Object.keys(deck.stickers.index).length, packs: d.packs, sticker: deck.stickers.packs[0], noPic: noPic && { en: noPic.en, emoji: noPic.emoji } }
      }),
  )
  return decks.filter((d) => d.pics >= 20).sort((a, b) => b.pics - a.pics)
})
// B needs a word without a picture (emoji fallback check)
const deckB = stickerDecks.find((d) => d.noPic) ?? stickerDecks[1]
const [deckA, deckC] = stickerDecks.filter((d) => d !== deckB)
const blobImgs = (sel) => page.locator(`${sel} img[src^="blob:"]`)
/** On the study page: answer cards until one with a picture is on top (the queue may start with words not rendered yet). */
async function cardWithPicture() {
  for (let i = 0; i < 8; i++) {
    if (await blobImgs('[data-tour=study-card]').first().waitFor({ timeout: 2500 }).then(() => true, () => false)) break
    await page.getByRole('button', { name: 'Lật thẻ' }).last().click({ timeout: 3000 }).catch(() => {})
    await page.getByRole('button', { name: 'Nhớ rồi' }).click({ timeout: 3000 }).catch(() => {})
    await page.waitForTimeout(500)
  }
  return blobImgs('[data-tour=study-card]').count()
}
async function stickerScreens(deckId, label) {
  await page.goto(`${base}/cards/${deckId}`)
  await blobImgs('main ul').first().waitFor({ timeout: 8000 }).catch(() => {})
  const list = await blobImgs('main ul').count()
  await page.waitForTimeout(800) // boot splash fade-out
  await page.screenshot({ path: `${outDir}/stickers-list-${label}.png` })
  await page.getByText('Học ngay').click({ timeout: 5000 }).catch(() => {})
  const card = await cardWithPicture()
  const alt = card ? await blobImgs('[data-tour=study-card]').first().getAttribute('alt') : ''
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${outDir}/stickers-card-${label}.png` })
  await page.goto(`${base}/cards/game?deck=${deckId}`)
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click({ timeout: 5000 }).catch(() => {})
  await blobImgs('main ul').first().waitFor({ timeout: 5000 }).catch(() => {})
  const game = await blobImgs('main ul').count()
  await page.waitForTimeout(700) // stagger
  await page.screenshot({ path: `${outDir}/stickers-game-${label}.png` })
  return { list, card, alt, game }
}
if (stickerDecks.length >= 3) {
  const a = await stickerScreens(deckA.id, 'light')
  check(`stickers online on ${deckA.id}: list ${a.list} img, card ${a.card} (alt "${a.alt}"), game ${a.game}`, a.list > 0 && a.card > 0 && !!a.alt && a.game > 0)
  await page.emulateMedia({ colorScheme: 'dark' })
  await stickerScreens(deckA.id, 'dark')
  await page.emulateMedia({ colorScheme: null })
  // deck B: download for offline from its page; the sticker pack is part of the deck's packs
  await page.goto(`${base}/cards/${deckB.id}`)
  const size = await page.locator('[data-tour=deck-offline] button').innerText()
  await page.locator('[data-tour=deck-offline] button').click()
  const cachedB = () =>
    page.evaluate(async (urls) => {
      const keys = new Set((await (await caches.open('bean-audio-v1')).keys()).map((r) => new URL(r.url).pathname))
      return urls.filter((u) => keys.has(u)).length
    }, deckB.packs)
  let have = await cachedB()
  for (let i = 0; i < 60 && have < deckB.packs.length; i++) await page.waitForTimeout(500), (have = await cachedB())
  check(`deck ${deckB.id} download includes its sticker pack (${have}/${deckB.packs.length} packs, button "${size.replace(/\s+/g, ' ')}")`, have === deckB.packs.length && deckB.packs.includes(deckB.sticker))
} else check(`need 3 decks with ≥20 stickers for the sticker checks (have ${stickerDecks.length})`, false)

await ctx.setOffline(true)
await page.goto(`${base}/category/explore`)
await page.locator('main a[href^="/topics/"]').first().waitFor({ timeout: 5000 }).catch(() => {})
check('category page offline', (await page.locator('main a[href^="/topics/"]').count()) === 7)
await page.screenshot({ path: `${outDir}/category.png` })
await page.goto(`${base}/topics/bedtime`)
// the app boots after the splash's first paint (vite.config.ts bootAfterPaint), i.e. possibly after `load`
await page.getByText('Bedtime').first().waitFor({ timeout: 5000 }).catch(() => {})
check('deep link offline', await page.getByText('Bedtime').first().isVisible())
await page.screenshot({ path: `${outDir}/topic.png`, fullPage: false })

const audioOk = await page.evaluate(async () => {
  const safety = await (await fetch('/content/topics/safety.json')).json()
  const hit = await (await caches.open('bean-audio-v1')).match(safety.audio.packs[0])
  return !!hit && (await hit.blob()).size > 0
})
check('unvisited topic audio offline', audioOk)

await page.locator('article button').first().click()
await page.waitForTimeout(300)
await page.getByRole('button', { name: /Bé nói được/ }).first().click()
await page.getByRole('tab', { name: 'Hội thoại' }).click()
await page.locator('a[href*="/dialogues/"]').first().click()
const playAll = page.getByRole('button', { name: /Phát cả đoạn/ })
await playAll.waitFor({ timeout: 5000 }).catch(() => {})
check('dialogue offline', await playAll.isVisible())
await page.screenshot({ path: `${outDir}/dialogue.png` })

await page.goto(`${base}/search?q=doi`)
await page.locator('article').first().waitFor({ timeout: 5000 }).catch(() => {})
check('search offline, accent-insensitive ("doi" → đói)', (await page.locator('article', { hasText: 'đói' }).count()) > 0)
await page.screenshot({ path: `${outDir}/search.png` })

await page.goto(`${base}/progress`)
await page.locator('p.text-2xl').nth(1).filter({ hasText: /^1/ }).waitFor({ timeout: 3000 }).catch(() => {})
const childStat = (await page.locator('p.text-2xl').nth(1).innerText()).replace(/\s/g, '')
check(`progress persisted (${childStat})`, childStat.startsWith('1/'))
await page.screenshot({ path: `${outDir}/progress.png` })

// sticker album offline: badge pictures come from the precached badge pack (blob: slices), earned = <img>,
// locked = silhouette (mask-image of the same slice)
await page.goto(`${base}/avatar`)
const album = page.locator('section[aria-labelledby=stickers-title]')
await album.locator('img[src^="blob:"]').first().waitFor({ timeout: 5000 }).catch(() => {})
const badgeArt = await album.evaluate((el) => ({
  earned: el.querySelectorAll('img[src^="blob:"]').length,
  locked: [...el.querySelectorAll('.badge-silhouette')].filter((s) => getComputedStyle(s).maskImage.includes('blob:')).length,
  slots: el.querySelectorAll('li').length,
}))
check(`album badge pictures offline (${badgeArt.earned} earned img + ${badgeArt.locked} silhouettes / ${badgeArt.slots})`, badgeArt.earned > 0 && badgeArt.earned + badgeArt.locked === badgeArt.slots)
await album.evaluate((el) => el.scrollIntoView())
await page.waitForTimeout(600) // list stagger
await page.screenshot({ path: `${outDir}/album.png` })
await page.emulateMedia({ colorScheme: 'dark' })
await page.screenshot({ path: `${outDir}/album-dark.png` })
await page.emulateMedia({ colorScheme: null })

// flash-cards: deck list + a study card work offline (deck JSON is precached; audio is per-deck opt-in)
const firstDeck = await page.evaluate(async () => (await (await fetch('/content/index.json')).json()).decks?.[0]?.id)
if (firstDeck) {
  // this deck's audio isn't downloaded (opt-in), so playing a word offline fails at the network: expected
  const before = errors.length
  await page.goto(`${base}/cards/${firstDeck}`)
  await page.getByText('Học ngay').click({ timeout: 5000 }).catch(() => {})
  await page.getByRole('button', { name: 'Lật thẻ' }).last().click({ timeout: 5000 }).catch(() => {})
  check('flash-card study offline', await page.getByRole('button', { name: 'Nhớ rồi' }).isVisible())
  await page.screenshot({ path: `${outDir}/card.png` })
  errors.splice(before, Infinity, ...errors.slice(before).filter((e) => !e.includes('ERR_INTERNET_DISCONNECTED')))
}

// word pictures offline: downloaded deck B keeps its stickers (+ emoji for words without one); deck C was
// never seen, so it shows emoji only, without errors
if (stickerDecks.length >= 3) {
  const before = errors.length
  await page.goto(`${base}/cards/${deckB.id}`)
  await blobImgs('main ul').first().waitFor({ timeout: 8000 }).catch(() => {})
  const listB = await blobImgs('main ul').count()
  let fallback = 'no word without picture'
  if (deckB.noPic) {
    const row = page.locator('main ul > li', { has: page.locator('[lang=en]', { hasText: new RegExp(`^${deckB.noPic.en}$`) }) }).first()
    fallback = (await row.locator('img').count()) === 0 && (await row.innerText()).includes(deckB.noPic.emoji) ? 'ok' : 'broken'
  }
  await page.getByText('Học ngay').click({ timeout: 5000 }).catch(() => {})
  const cardB = await cardWithPicture()
  await page.screenshot({ path: `${outDir}/stickers-card-offline.png` })
  await page.goto(`${base}/cards/game?deck=${deckB.id}`)
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click({ timeout: 5000 }).catch(() => {})
  await blobImgs('main ul').first().waitFor({ timeout: 5000 }).catch(() => {})
  const gameB = await blobImgs('main ul').count()
  check(`stickers offline on downloaded ${deckB.id}: list ${listB}, card ${cardB}, game ${gameB}, emoji fallback "${deckB.noPic?.en}" ${fallback}`, listB > 0 && cardB > 0 && gameB > 0 && fallback === 'ok')
  await page.goto(`${base}/cards/${deckC.id}`)
  await page.locator('main ul > li').first().waitFor({ timeout: 5000 }).catch(() => {})
  await page.waitForTimeout(800)
  const c = await page.locator('main ul').evaluate((ul) => ({ imgs: ul.querySelectorAll('img').length, rows: ul.children.length }))
  check(`unseen ${deckC.id} offline: emoji only, no broken images (${c.imgs} img / ${c.rows} rows)`, c.imgs === 0 && c.rows > 0)
  // fetching C's pack offline fails at the network: expected (the UI falls back silently)
  errors.splice(before, Infinity, ...errors.slice(before).filter((e) => !e.includes('ERR_INTERNET_DISCONNECTED')))
}

// AA-07 / AA-06: fresh install → onboarding → working adult at B1 in 3 taps; sees only adult content in range.
{
  const fresh = await browser.newContext({ viewport: { width: 390, height: 844 } })
  await fresh.addInitScript(() => {
    if (!localStorage.getItem('bean-settings')) localStorage.setItem('bean-settings', JSON.stringify({ state: { toursSeen: ['home-v2', 'category', 'onboarding'] }, version: 1 }))
  })
  const p = await fresh.newPage()
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(base)
  await p.waitForURL(/\/onboarding/, { timeout: 5000 }).catch(() => {})
  check('fresh install opens onboarding', p.url().includes('/onboarding'))
  await p.getByRole('radio', { name: /Người đi làm/ }).click()
  await p.getByRole('radio', { name: /^B1/ }).click()
  await p.getByRole('button', { name: 'Bắt đầu học' }).click()
  await p.waitForURL((u) => u.pathname === '/', { timeout: 5000 }).catch(() => {})
  await p.locator('a[href^="/category/"]').first().waitFor({ timeout: 5000 }).catch(() => {})
  const hrefs = await p.locator('a[href^="/topics/"], a[href^="/category/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')))
  check(
    `adult B1 home: only common phrases (${hrefs.length} links)`,
    hrefs.filter((h) => h.startsWith('/category/')).length === 4 && hrefs.every((h) => h.startsWith('/topics/cp-') || h.startsWith('/category/cp-')),
  )
  check('adult copy has no "bé" on home', !/(^|[^a-zà-ỹ])bé([^a-zà-ỹ]|$)/i.test(await p.locator('main').first().innerText()))
  await p.screenshot({ path: `${outDir}/home-adult.png` })
  await p.goto(`${base}/topics/cp-softeners`)
  await p.locator('article').first().waitFor({ timeout: 5000 }).catch(() => {})
  const levels = await p.locator('article span.rounded-full').allInnerTexts()
  check(`adult B1 topic shows A2–B2 only (${[...new Set(levels.filter((l) => /^[ABC][12]$/.test(l)))].join(',')})`, levels.length > 0 && !levels.some((l) => l === 'A1' || l === 'C1'))
  await p.screenshot({ path: `${outDir}/topic-adult.png` })
  await fresh.close()
}

check(`no console errors ${errors.length ? JSON.stringify(errors) : ''}`, errors.length === 0)
await browser.close()
