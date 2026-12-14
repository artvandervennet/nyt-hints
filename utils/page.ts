// Everything the extension reads from the NYT page: which puzzle it shows and which crossword clue is selected.
// NYT's class names carry a suffix that changes from one build to the next, so every selector matches on a part of the name.

import { clueKey, game, isoDate, localIsoDate } from './games'
import type { GameId } from './games'
import type { Clue, Puzzle } from './types'

interface InlineGameData {
  date: string | null
  center: string | null
  outer: string | null
  sides: string | null
}

// The Spelling Bee and Letter Boxed pages carry today's puzzle in an inline script, which says exactly which puzzle the page shows.
function inlineGameData(): InlineGameData | null {
  for (const script of document.scripts) {
    const text = script.textContent
    if (!text || !text.includes('gameData')) continue
    const date = /"printDate":"(\d{4}-\d{2}-\d{2})"/.exec(text)
    const center = /"centerLetter":"([a-z])"/i.exec(text)
    const outer = /"outerLetters":\[([^\]]*)\]/.exec(text)
    const sides = /"sides":\[([^\]]*)\]/.exec(text)
    return {
      date: date ? date[1]! : null,
      center: center ? center[1]!.toUpperCase() : null,
      outer: outer ? outer[1]!.replace(/[^a-z]/gi, '').toUpperCase() : null,
      sides: sides ? sides[1]!.replace(/[^a-z,]/gi, '').toUpperCase() : null,
    }
  }
  return null
}

/** The day of the puzzle on this page, as 2026-12-14, or null when the page doesn't say. */
export function expectedDate(id: GameId, pathname = location.pathname): string | null {
  const { kind, rollsAtLocalMidnight } = game(id)
  if (kind === 'crossword') {
    const inUrl = /\/(\d{4})\/(\d{1,2})\/(\d{1,2})(?:\/|$)/.exec(pathname)
    if (inUrl) return `${inUrl[1]}-${inUrl[2]!.padStart(2, '0')}-${inUrl[3]!.padStart(2, '0')}`
    const shown = document.querySelector('[class*="xwd__details--date"]')
    return isoDate(shown?.textContent ?? '') ?? isoDate(document.title)
  }
  if (kind === 'bee' || kind === 'letterboxed') return inlineGameData()?.date ?? null
  return rollsAtLocalMidnight ? localIsoDate() : null
}

/**
 * Compares the puzzle on the page with word.tips' puzzle, where the page shows enough to do so.
 * true: the same puzzle. false: another one. null: the page doesn't tell.
 */
export function contentMatches(puzzle: Puzzle): boolean | null {
  if ('center' in puzzle) {
    const data = inlineGameData()
    if (!data?.center || !data.outer) return null
    const sorted = (letters: string) => [...letters].sort().join('')
    return data.center === puzzle.center && sorted(data.outer) === sorted(puzzle.outer.join(''))
  }
  if ('sides' in puzzle) {
    const data = inlineGameData()
    if (!data?.sides) return null
    return data.sides === puzzle.sides.join(',')
  }
  if ('clues' in puzzle) {
    const onPage = new Set<string>()
    for (const shown of document.querySelectorAll('[class*="xwd__clue--text"]')) {
      const key = clueKey(shown.textContent)
      if (key) onPage.add(key)
    }
    if (onPage.size < 5 || !puzzle.clues.length) return null
    const shared = puzzle.clues.filter(c => onPage.has(clueKey(c.clue))).length
    const ratio = shared / puzzle.clues.length
    if (ratio >= 0.6) return true
    if (ratio <= 0.2) return false
  }
  return null
}

/** The clue the player has selected in the crossword, as one of word.tips' clues. */
export function selectedClue(clues: readonly Clue[]): Clue | null {
  const selected = document.querySelector('[class*="xwd__clue--selected"]')
  if (selected) {
    const key = clueKey(selected.querySelector('[class*="xwd__clue--text"]')?.textContent)
    const number = Number.parseInt(selected.querySelector('[class*="xwd__clue--label"]')?.textContent ?? '', 10)
    const title = selected
      .closest('[class*="xwd__clue-list--wrapper"]')
      ?.querySelector('[class*="xwd__clue-list--title"]')
      ?.textContent ?? ''
    const dir = /down/i.test(title) ? 'D' : /across/i.test(title) ? 'A' : null

    // The same words can be a clue twice in one puzzle, so the number and the direction settle it.
    let hits = key ? clues.filter(c => clueKey(c.clue) === key) : []
    if (hits.length > 1 && !Number.isNaN(number)) hits = hits.filter(c => c.num === number)
    if (hits.length > 1 && dir) hits = hits.filter(c => c.dir === dir)
    if (hits[0]) return hits[0]
    if (!Number.isNaN(number) && dir) {
      const byNumber = clues.find(c => c.num === number && c.dir === dir)
      if (byNumber) return byNumber
    }
  }
  // The bar above the board shows the selected clue as "6D".
  const bar = /(\d+)\s*([AD])/i.exec(document.querySelector('[class*="xwd__clue-bar-desktop--number"]')?.textContent ?? '')
  if (!bar) return null
  const number = Number(bar[1])
  const dir = bar[2]!.toUpperCase()
  return clues.find(c => c.num === number && c.dir === dir) ?? null
}

/** How a clue is named in the panel and on NYT's clue bar: "6D". */
export function clueId(clue: Clue): string {
  return `${clue.num}${clue.dir}`
}
