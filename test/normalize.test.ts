import { expect, test } from 'vitest'
import { normalize, normalizeClueHints } from '@/utils/normalize'

test('normalize finds the data node wherever it sits', () => {
  const nodes = [{ navItems: [] }, {}, {
    date: '2026-12-14',
    clues: [
      { clue: 'Assistant', slug: 'assistant', direction: 'ACROSS', num: 1, word: 'aide' },
      { clue: 'Dole out', slug: 'dole-out', direction: 'DOWN', num: 2, word: 'ALLOT' },
    ],
  }]
  expect(normalize('midi', nodes)).toEqual({
    kind: 'crossword',
    puzzles: [{
      date: '2026-12-14',
      clues: [
        { num: 1, dir: 'A', clue: 'Assistant', slug: 'assistant', word: 'AIDE' },
        { num: 2, dir: 'D', clue: 'Dole out', slug: 'dole-out', word: 'ALLOT' },
      ],
    }],
  })
  expect(() => normalize('midi', [{ unrelated: true }])).toThrow(/changed its data format/)
})

test('a field of the wrong type becomes empty, not an error', () => {
  const [puzzle] = normalize('wordle', [{ solutions: [{ date: 20261214, number: '2004', answer: null, hints: 'none' }] }]).puzzles
  expect(puzzle).toEqual({ date: null, number: null, answer: '', hints: [] })
})

test('Wordle hints come in the order of their number', () => {
  const data = normalize('wordle', [{
    solutions: [{ date: '2026-12-14', number: 2004, answer: 'vista', hints: [{ number: 2, value: 'second' }, { number: 1, value: 'first' }] }],
  }])
  expect(data.puzzles[0]).toMatchObject({ answer: 'VISTA', hints: ['first', 'second'] })
})

test('Connections keeps today and three days before it', () => {
  const group = (name: string) => ({ name, hint: `about ${name}`, words: ['a', 'b', 'c', 'd'] })
  const past = (date: string) => ({ date, number: 1, groups: [group('old')] })
  const data = normalize('connections', [{
    puzzleDate: '2026-12-14',
    solutions: { number: 900, groups: [group('one')] },
    pastSolutions: { december: [past('2026-12-13'), past('2026-12-12'), past('2026-12-11'), past('2026-12-10')] },
  }])
  expect(data.puzzles.map(puzzle => puzzle.date)).toEqual(['2026-12-14', '2026-12-13', '2026-12-12', '2026-12-11'])
  expect(data.kind === 'connections' && data.puzzles[0]!.groups[0]).toEqual({ name: 'one', hint: 'about one', words: ['A', 'B', 'C', 'D'] })
})

test('the Sports Edition has today and yesterday', () => {
  const day = (date: string) => ({ date, number: 5, groups: [] })
  const data = normalize('sports', [{ solutions: { today: day('2026-12-14'), yesterday: day('2026-12-13') } }])
  expect(data.puzzles.map(puzzle => puzzle.date)).toEqual(['2026-12-14', '2026-12-13'])
})

test('a Pips board keeps its empty squares', () => {
  const data = normalize('pips', [{
    solutions: {
      date: '2026-12-14',
      easy: { width: 2, height: 1, values: [[4, null]], directions: [['R', null]], colors: [[1, null]], labels: [[null, '>3']] },
    },
  }])
  expect(data.puzzles[0]).toEqual({
    date: '2026-12-14',
    levels: { easy: { width: 2, height: 1, values: [[4, null]], directions: [['R', null]], colors: [[1, null]], labels: [[null, '>3']] } },
  })
})

test('clue hints come back weakest first', () => {
  const hints = normalizeClueHints([{
    hints: [{ type: 'anagram', hint: 'baba' }, { type: 'another clue', hint: 'Swedish band' }, { type: 'meaning', hint: 'x' }, { type: 'meaning', hint: '' }],
  }])
  expect(hints.map(hint => hint.type)).toEqual(['meaning', 'another clue', 'anagram'])
})
