// @vitest-environment happy-dom

// The crossword markup below has the structure and the class names of NYT's own page, with clues made up for this test.

import { beforeEach, expect, test } from 'vitest'
import { contentMatches, expectedDate, selectedClue } from '@/utils/page'
import type { Clue, CrosswordPuzzle } from '@/utils/types'

const clue = (num: number, dir: Clue['dir'], text: string): Clue => ({ num, dir, clue: text, slug: 'x', word: 'X' })

const CLUES = [
  clue(1, 'A', 'Place to sit'),
  clue(5, 'A', '"Well, then ..."'),
  clue(6, 'A', 'Sound of a clock'),
  clue(7, 'A', 'Opposite of north'),
  clue(8, 'A', 'Sound of a clock'),
  clue(1, 'D', 'Baker\'s need'),
  clue(2, 'D', 'Colour of the sky'),
  clue(6, 'D', 'Compass point: Abbr.'),
]

const PUZZLE: CrosswordPuzzle = { date: '2026-12-14', clues: CLUES }

function crosswordPage(selected: string | null, bar = '') {
  const list = (title: string, dir: Clue['dir']) => `
    <div class="xwd__clue-list--wrapper">
      <h3 class="xwd__clue-list--title">${title}</h3>
      <ol class="xwd__clue-list--list">
        ${CLUES.filter(c => c.dir === dir).map(c => `
          <li class="xwd__clue--li${`${c.num}${c.dir}` === selected ? ' xwd__clue--selected' : ''}">
            <span class="xwd__clue--label">${c.num}</span>
            <span class="xwd__clue--text xwd__clue-format">${c.clue.replaceAll('"', '&quot;')}</span>
          </li>`).join('')}
      </ol>
    </div>`
  document.body.innerHTML = `
    <div class="xwd__details--date">Monday, December 14, 2026</div>
    <div class="xwd__clue-bar-desktop--bar"><div class="xwd__clue-bar-desktop--number">${bar}</div></div>
    <section class="xwd__layout--cluelists">${list('Across', 'A')}${list('Down', 'D')}</section>`
}

beforeEach(() => {
  document.body.innerHTML = ''
  document.title = ''
})

test('the selected clue is found by its words', () => {
  crosswordPage('6D')
  expect(selectedClue(CLUES)).toBe(CLUES[7])
})

test('the same words twice are told apart by the number', () => {
  crosswordPage('8A')
  expect(selectedClue(CLUES)).toBe(CLUES[4])
})

test('a clue word.tips words differently is found by number and direction', () => {
  crosswordPage('2D')
  const reworded = CLUES.map(c => (c.num === 2 ? { ...c, clue: 'Hue overhead' } : c))
  expect(selectedClue(reworded)).toBe(reworded[6])
})

test('without a selected clue in the list, the bar above the board says which it is', () => {
  crosswordPage(null, '5A')
  expect(selectedClue(CLUES)).toBe(CLUES[1])
})

test('no selected clue anywhere gives none', () => {
  crosswordPage(null)
  expect(selectedClue(CLUES)).toBeNull()
})

test('the crossword on the page is compared by its clues', () => {
  crosswordPage(null)
  expect(contentMatches(PUZZLE)).toBe(true)
  const another = { date: '2026-12-13', clues: CLUES.map(c => ({ ...c, clue: `Not ${c.clue}` })) }
  expect(contentMatches(another)).toBe(false)
})

test('before the clues are on the page there is nothing to compare', () => {
  document.body.innerHTML = '<div class="xwd__details--date">Monday, December 14, 2026</div>'
  expect(contentMatches(PUZZLE)).toBeNull()
})

test('a crossword\'s date comes from the address, then from the page', () => {
  crosswordPage(null)
  expect(expectedDate('mini', '/crosswords/game/mini')).toBe('2026-12-14')
  expect(expectedDate('mini', '/crosswords/game/mini/2026/12/9')).toBe('2026-12-09')
  document.body.innerHTML = ''
  document.title = 'Sunday, December 13, 2026 The Mini puzzle — The New York Times'
  expect(expectedDate('mini', '/crosswords/game/mini')).toBe('2026-12-13')
})

test('the Spelling Bee page says which puzzle it shows in an inline script', () => {
  const script = document.createElement('script')
  script.textContent = 'window.gameData = {"today":{"printDate":"2026-12-14","centerLetter":"t","outerLetters":["a","c","i","l","n","o"]}}'
  document.body.append(script)
  expect(expectedDate('bee', '/puzzles/spelling-bee')).toBe('2026-12-14')
  const bee = { date: '2026-12-14', center: 'T', outer: ['O', 'N', 'L', 'I', 'C', 'A'], pangrams: [], answers: [] }
  expect(contentMatches(bee)).toBe(true)
  expect(contentMatches({ ...bee, center: 'A' })).toBe(false)
})

test('the Letter Boxed page is compared by its sides', () => {
  const script = document.createElement('script')
  script.textContent = 'window.gameData = {"printDate":"2026-12-14","sides":["ABC","DEF","GHI","JKL"]}'
  document.body.append(script)
  const boxed = { date: '2026-12-14', sides: ['ABC', 'DEF', 'GHI', 'JKL'], ourSolution: [], others: [] }
  expect(contentMatches(boxed)).toBe(true)
  expect(contentMatches({ ...boxed, sides: ['ABC', 'DEF', 'GHI', 'JKM'] })).toBe(false)
})
