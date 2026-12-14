// Which NYT page is which game, where word.tips keeps that game's hints, and the date helpers that line a puzzle up with its hints.
// The background script and the panel both use this.

import type { GameKind } from './types'

export interface Game {
  label: string
  kind: GameKind
  /** The paths on nytimes.com that are this game. */
  path: RegExp
  /** The word.tips page with the game's hints. */
  page: string
  /** The folder word.tips files a crossword's per-clue pages under. */
  clueSource?: string
  /** The puzzle changes with the date on the player's clock. */
  rollsAtLocalMidnight?: boolean
}

export const GAMES = {
  wordle: {
    label: 'Wordle',
    kind: 'wordle',
    path: /^\/games\/wordle/,
    page: 'todays-wordle-answer',
    rollsAtLocalMidnight: true,
  },
  connections: {
    label: 'Connections',
    kind: 'connections',
    path: /^\/games\/connections/,
    page: 'connections-hints-today',
    rollsAtLocalMidnight: true,
  },
  strands: {
    label: 'Strands',
    kind: 'strands',
    path: /^\/games\/strands/,
    page: 'todays-nyt-strands-hints-spangram-answers',
    rollsAtLocalMidnight: true,
  },
  mini: {
    label: 'The Mini',
    kind: 'crossword',
    path: /^\/crosswords\/game\/mini/,
    page: 'todays-nyt-mini-crossword-clues-answers',
    clueSource: 'ny-times-mini',
  },
  midi: {
    label: 'The Midi',
    kind: 'crossword',
    path: /^\/crosswords\/game\/midi/,
    page: 'nyt-midi-crossword-todays-hints-answers',
    clueSource: 'ny-times-midi',
  },
  crossword: {
    label: 'The Crossword',
    kind: 'crossword',
    path: /^\/crosswords\/game\/daily/,
    page: 'todays-nyt-the-crossword-clues-answers-hints',
    clueSource: 'ny-times',
  },
  bee: {
    label: 'Spelling Bee',
    kind: 'bee',
    path: /^\/puzzles\/spelling-bee/,
    page: 'spelling-bee-answers',
  },
  letterboxed: {
    label: 'Letter Boxed',
    kind: 'letterboxed',
    path: /^\/puzzles\/letter-boxed/,
    page: 'letterboxed-todays-hints-answers',
  },
  pips: {
    label: 'Pips',
    kind: 'pips',
    path: /^\/games\/pips/,
    page: 'nyt-pips-todays-hints-answers',
    rollsAtLocalMidnight: true,
  },
  sports: {
    label: 'Connections: Sports Edition',
    kind: 'connections',
    path: /^\/athletic\/connections-sports-edition/,
    page: 'nyt-connections-sports-edition-hints-answers',
    rollsAtLocalMidnight: true,
  },
} satisfies Record<string, Game>

export type GameId = keyof typeof GAMES

export const GAME_IDS = Object.keys(GAMES) as GameId[]

export const SITE = 'https://word.tips'

export function game(id: GameId): Game {
  return GAMES[id]
}

export function isGameId(value: unknown): value is GameId {
  return typeof value === 'string' && Object.hasOwn(GAMES, value)
}

export function gameForPath(pathname: string): GameId | null {
  return GAME_IDS.find(id => GAMES[id].path.test(pathname)) ?? null
}

export function pageUrl(id: GameId): string {
  return `${SITE}/${GAMES[id].page}/`
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const pad = (n: number | string) => String(n).padStart(2, '0')

/**
 * Reads "2026-12-14", "2026-12-14T00:00:00.000Z", "December 14, 2026", "Monday, December 14, 2026" and "Dec 14, 2026".
 * Gives "2026-12-14", or null when the text has no date.
 */
export function isoDate(text: unknown): string | null {
  if (typeof text !== 'string') return null
  const iso = /\d{4}-\d{2}-\d{2}/.exec(text)
  if (iso) return iso[0]
  const long = /([A-Za-z]{3,})\.?\s+(\d{1,2}),?\s+(\d{4})/.exec(text)
  if (!long) return null
  const month = MONTHS.indexOf(long[1]!.slice(0, 3).toLowerCase())
  if (month < 0) return null
  return `${long[3]}-${pad(month + 1)}-${pad(long[2]!)}`
}

export function localIsoDate(now = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** "2026-12-14" becomes "Mon 14 Dec". */
export function shortDate(iso: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '')
  if (!m) return iso || 'an unknown date'
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  const month = MONTHS[d.getMonth()]!
  return `${DAYS[d.getDay()]} ${d.getDate()} ${month[0]!.toUpperCase()}${month.slice(1)}`
}

export interface Picked<P> {
  puzzle: P
  /** true for the exact date, false when only another day is on offer, null when the page gave no date to compare with. */
  match: boolean | null
}

/**
 * Chooses which of word.tips' puzzles to show for the date the player is on.
 * A later puzzle is never chosen: word.tips publishes some answers a day early.
 */
export function pickPuzzle<P extends { date: string | null }>(puzzles: readonly P[], expectedDate: string | null): Picked<P> | null {
  const first = puzzles[0]
  if (!first) return null
  if (!expectedDate) return { puzzle: first, match: null }
  const exact = puzzles.find(p => p.date === expectedDate)
  if (exact) return { puzzle: exact, match: true }
  const earlier = puzzles
    .filter((p): p is P & { date: string } => !!p.date && p.date < expectedDate)
    .sort((a, b) => (a.date < b.date ? 1 : -1))[0]
  if (earlier) return { puzzle: earlier, match: false }
  const undated = puzzles.find(p => !p.date)
  return undated ? { puzzle: undated, match: null } : null
}

/**
 * A fingerprint of one puzzle's content.
 * The panel forgets what was revealed when this changes, so yesterday's clicks never uncover today's answers.
 */
export function puzzleId(puzzle: unknown): string {
  const text = JSON.stringify(puzzle)
  let hash = 5381
  for (let i = 0; i < text.length; i++) hash = ((hash * 33) ^ text.charCodeAt(i)) >>> 0
  return `${hash.toString(36)}:${text.length}`
}

/** Clue text as a key to compare by: the two sites differ in quote marks and spacing. */
export function clueKey(text: string | null | undefined): string {
  return (text ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '')
}
