import { expect, test } from 'vitest'
import { gameForPath, isoDate, pickPuzzle, puzzleId, shortDate } from '@/utils/games'

test('isoDate reads the date formats both sites use', () => {
  expect(isoDate('2026-12-14T00:00:00.000Z')).toBe('2026-12-14')
  expect(isoDate('Monday, December 14, 2026')).toBe('2026-12-14')
  expect(isoDate('Dec 4, 2026')).toBe('2026-12-04')
  expect(isoDate('Today\'s Letter Boxed Hints & Answers for December 14, 2026')).toBe('2026-12-14')
  expect(isoDate('The New York Times Crossword')).toBeNull()
  expect(isoDate(undefined)).toBeNull()
})

test('shortDate names the day', () => {
  expect(shortDate('2026-12-14')).toBe('Mon 14 Dec')
  expect(shortDate(null)).toBe('an unknown date')
})

test('pickPuzzle never shows a later puzzle', () => {
  const puzzles = [{ date: '2026-12-14' }, { date: '2026-12-15' }, { date: '2026-12-13' }]
  expect(pickPuzzle(puzzles, '2026-12-14')).toEqual({ puzzle: puzzles[0], match: true })
  expect(pickPuzzle(puzzles, '2026-12-16')).toEqual({ puzzle: puzzles[1], match: false })
  expect(pickPuzzle([{ date: '2026-12-15' }], '2026-12-14')).toBeNull()
  expect(pickPuzzle(puzzles, null)).toEqual({ puzzle: puzzles[0], match: null })
  expect(pickPuzzle([], '2026-12-14')).toBeNull()
})

test('puzzleId changes with the puzzle and nothing else', () => {
  const monday = { date: '2026-12-14', number: 2004, answer: 'VISTA', hints: ['a'] }
  const tuesday = { date: '2026-12-15', number: 2005, answer: 'OTHER', hints: ['b'] }
  expect(puzzleId(structuredClone(monday))).toBe(puzzleId(monday))
  expect(puzzleId(tuesday)).not.toBe(puzzleId(monday))
  // The same date with other content: word.tips corrected or replaced the puzzle.
  expect(puzzleId({ ...monday, answer: 'OTHER' })).not.toBe(puzzleId(monday))
})

test('gameForPath maps NYT paths to games', () => {
  expect(gameForPath('/games/wordle/index.html')).toBe('wordle')
  expect(gameForPath('/crosswords/game/daily/2026/12/14')).toBe('crossword')
  expect(gameForPath('/crosswords/game/mini')).toBe('mini')
  expect(gameForPath('/puzzles/spelling-bee')).toBe('bee')
  expect(gameForPath('/athletic/connections-sports-edition')).toBe('sports')
  expect(gameForPath('/crosswords/archive')).toBeNull()
})
