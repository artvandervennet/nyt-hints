// Fetches every game's page from word.tips and checks that the data still has the shape the panel needs.
// If word.tips changes its format, this is where it shows first. Run it with `pnpm test:live`.

import { expect, test } from 'vitest'
import { parsePage } from '@/utils/devalue'
import { GAME_IDS, localIsoDate, pageUrl } from '@/utils/games'
import { normalize } from '@/utils/normalize'
import type { GameKind, Puzzle, PuzzleByKind } from '@/utils/types'

const filled: { [Kind in GameKind]: (puzzle: PuzzleByKind[Kind]) => unknown } = {
  wordle: puzzle => puzzle.answer.length === 5 && puzzle.hints.length > 0,
  connections: puzzle => puzzle.groups.length === 4 && puzzle.groups.every(group => group.words.length === 4 && group.name),
  strands: puzzle => puzzle.spangram && puzzle.answers.length > 0 && puzzle.clue,
  crossword: puzzle => puzzle.clues.length > 5 && puzzle.clues.every(clue => clue.word && clue.clue && clue.slug && clue.num),
  bee: puzzle => puzzle.center.length === 1 && puzzle.outer.length === 6 && puzzle.answers.length > 5,
  letterboxed: puzzle => puzzle.sides.length === 4 && puzzle.ourSolution.length > 0,
  pips: puzzle => puzzle.levels.easy?.values.flat().some(value => value != null) && puzzle.levels.easy.directions.flat().some(Boolean),
}

test.each(GAME_IDS)('word.tips still serves %s in the shape the panel reads', async (id) => {
  const response = await fetch(`${pageUrl(id)}__data.json`)
  expect(response.status).toBe(200)
  const data = normalize(id, parsePage(await response.json()))
  console.log(`${id}: ${data.puzzles.map(puzzle => puzzle.date).join(', ')} (today is ${localIsoDate()})`)
  expect(data.puzzles[0]!.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  expect((filled[data.kind] as (puzzle: Puzzle) => unknown)(data.puzzles[0]!), 'the puzzle has its fields').toBeTruthy()
  // A pause, so ten requests don't reach word.tips in one burst.
  await new Promise(resolve => setTimeout(resolve, 500))
})
