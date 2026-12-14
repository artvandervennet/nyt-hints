// Fetches the hints from word.tips for the panel.
// The panel can't do this itself: it runs under nytimes.com's cross-origin rules, and only the background page gets the extension's access to word.tips.

import { parsePage } from '@/utils/devalue'
import { game, isGameId, isoDate, pageUrl, SITE } from '@/utils/games'
import type { GameId } from '@/utils/games'
import { normalize, normalizeClueHints } from '@/utils/normalize'
import type { ClueHint, ClueHintsResponse, GameData, GameResponse, Message } from '@/utils/types'

const CACHE_VERSION = 1
/** How often to look again for a puzzle word.tips doesn't have yet. */
const RECHECK_MS = 10 * 60 * 1000
/** A stored puzzle for the right date is used this long. */
const MAX_AGE_MS = 6 * 60 * 60 * 1000
const TIMEOUT_MS = 15_000

interface Stored {
  v: number
  fetchedAt: number
  data: GameData
}

const message = (err: unknown) => (err instanceof Error ? err.message : String(err))

async function fetchNodes(url: string): Promise<unknown[]> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(url, { credentials: 'omit', cache: 'no-store', signal: controller.signal })
    if (!res.ok) throw new Error(`word.tips answered ${res.status}`)
    return parsePage(await res.json())
  }
  catch (err) {
    if (err instanceof Error && err.name === 'AbortError') throw new Error('word.tips took too long to answer')
    throw err
  }
  finally {
    clearTimeout(timer)
  }
}

async function loadGame(id: GameId, wantDate: string | null, force: boolean): Promise<GameResponse> {
  const key = `game:${id}`
  const stored = (await browser.storage.local.get(key))[key] as Stored | undefined
  const cached = stored?.v === CACHE_VERSION ? stored : null

  if (cached && !force) {
    const age = Date.now() - cached.fetchedAt
    const hasDate = !!wantDate && cached.data.puzzles.some(p => p.date === wantDate)
    if (age < RECHECK_MS || (hasDate && age < MAX_AGE_MS)) {
      return { ok: true, data: cached.data, fetchedAt: cached.fetchedAt }
    }
  }

  try {
    const data = normalize(id, await fetchNodes(`${pageUrl(id)}__data.json`))
    const fetchedAt = Date.now()
    await browser.storage.local.set({ [key]: { v: CACHE_VERSION, fetchedAt, data } satisfies Stored })
    return { ok: true, data, fetchedAt }
  }
  catch (err) {
    // An old copy with a warning beats an empty panel.
    if (cached) return { ok: true, data: cached.data, fetchedAt: cached.fetchedAt, stale: true, error: message(err) }
    return { ok: false, error: message(err) }
  }
}

export default defineBackground(() => {
  // Two tabs that ask for the same game at once share one fetch.
  const inFlight = new Map<string, Promise<GameResponse>>()
  const clueHints = new Map<string, ClueHint[]>()

  function getGame(id: string, wantDate: string | null, force: boolean): Promise<GameResponse> {
    if (!isGameId(id)) return Promise.resolve({ ok: false, error: 'Unknown game' })
    const key = `${id}|${wantDate ?? ''}|${force ? 1 : 0}`
    let job = inFlight.get(key)
    if (!job) {
      job = loadGame(id, wantDate, force).finally(() => inFlight.delete(key))
      inFlight.set(key, job)
    }
    return job
  }

  async function getClueHints(id: string, slug: string): Promise<ClueHintsResponse> {
    const source = isGameId(id) ? game(id).clueSource : undefined
    if (!source || typeof slug !== 'string' || !slug || slug.length > 300) return { ok: false, error: 'Unknown clue' }
    const key = `${source}/${slug}`
    const known = clueHints.get(key)
    if (known) return { ok: true, hints: known }
    try {
      const hints = normalizeClueHints(await fetchNodes(`${SITE}/crossword-solver/${source}/${encodeURIComponent(slug)}/__data.json`))
      clueHints.set(key, hints)
      return { ok: true, hints }
    }
    catch (err) {
      return { ok: false, error: message(err) }
    }
  }

  // Returning a promise from the listener is how Firefox sends the answer back.
  browser.runtime.onMessage.addListener((msg: Message | null | undefined) => {
    if (!msg || typeof msg !== 'object') return undefined
    if (msg.type === 'getGame') return getGame(msg.game, isoDate(msg.wantDate), !!msg.force)
    if (msg.type === 'getClueHints') return getClueHints(msg.game, msg.slug)
    return undefined
  })
})
