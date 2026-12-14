import { expect, test } from 'vitest'
import { ref } from 'vue'
import { createPuzzleMemory } from '@/composables/puzzleMemory'

test('what was uncovered belongs to one puzzle', () => {
  const puzzle = ref('monday')
  const memory = createPuzzleMemory(puzzle)
  memory.show('answer')
  expect(memory.isShown('answer')).toBe(true)

  puzzle.value = 'tuesday'
  expect(memory.isShown('answer')).toBe(false)

  // Going back does not bring it back either: the next puzzle threw it away.
  puzzle.value = 'monday'
  expect(memory.isShown('answer')).toBe(false)
})

test('loading the same puzzle again keeps what was uncovered', () => {
  const puzzle = ref('monday')
  const memory = createPuzzleMemory(puzzle)
  memory.show('answer')
  memory.keepClueHints('1A', { ok: true, hints: [] })

  // While the hints are fetched again there is no puzzle.
  puzzle.value = ''
  expect(memory.isShown('answer')).toBe(false)
  puzzle.value = 'monday'
  expect(memory.isShown('answer')).toBe(true)
  expect(memory.clueHints('1A')).toEqual({ ok: true, hints: [] })
})

test('another game starts with nothing uncovered', () => {
  const puzzle = ref('monday')
  const memory = createPuzzleMemory(puzzle)
  memory.show('answer')
  memory.forget()
  expect(memory.isShown('answer')).toBe(false)
})
