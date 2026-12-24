// Byte-range packs: many small files concatenated into one immutable .bin (scripts/lib/packs.mjs).
// One fetch per pack; each item becomes a Blob slice (no copy) behind a cached object URL.
// Used for audio clips (features/audio) and reward badge images (features/rewards).

// A pack can be MBs (a topic's audio ≈ 1.5 MB). Prefetching starts only once the first screen has had time to
// paint, so it never competes with the app shell and content JSON for bandwidth while the app opens.
// A tap before then still loads the pack right away (url() → load()).
const STARTUP_MS = 3000
const afterStartup = new Promise((resolve) => setTimeout(resolve, Math.max(0, STARTUP_MS - performance.now())))

/** pack URLs + item key → [packIdx, byteOffset, byteLength] */
export type PackIndex = { packs: string[]; index: Record<string, [number, number, number]> }

export class PackStore {
  private items = new Map<string, { pack: string; start: number; end: number }>()
  private blobs = new Map<string, Blob>()
  private loads = new Map<string, Promise<Blob>>()
  private urls = new Map<string, string>()

  private readonly type: string
  private readonly read: (url: string) => Promise<Blob>

  constructor(type: string, read: (url: string) => Promise<Blob>) {
    this.type = type
    this.read = read
  }

  /** Make items resolvable and start loading their packs (in the background, after startup). */
  register({ packs, index }: PackIndex) {
    for (const [key, [i, off, len]] of Object.entries(index)) this.items.set(key, { pack: packs[i], start: off, end: off + len })
    void afterStartup.then(() => packs.forEach((url) => void this.load(url).catch(() => {})))
  }

  load(url: string) {
    let p = this.loads.get(url)
    if (!p) {
      p = this.read(url).then((blob) => (this.blobs.set(url, blob), blob))
      p.catch(() => this.loads.delete(url)) // allow retry
      this.loads.set(url, p)
    }
    return p
  }

  /** Object URL for an item if its pack is already in memory (sync → keeps the iOS user-gesture chain). */
  urlNow(key: string) {
    const cached = this.urls.get(key)
    if (cached) return cached
    const it = this.items.get(key)
    const blob = it && this.blobs.get(it.pack)
    if (!it || !blob) return null
    const url = URL.createObjectURL(blob.slice(it.start, it.end, this.type))
    this.urls.set(key, url)
    return url
  }

  /** Object URL for an item once its pack has loaded; null if unknown. Rejects if the pack fails. */
  async url(key: string) {
    const it = this.items.get(key)
    if (!it) return null
    await this.load(it.pack)
    return this.urlNow(key)
  }
}
