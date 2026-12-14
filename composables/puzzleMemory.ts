// What the player uncovered in the panel, kept for one puzzle.
// Every key is stored with the puzzle's fingerprint in front, so a click on yesterday's puzzle can never uncover today's answer.

import { inject, provide, reactive, watch } from 'vue'
import type { InjectionKey, Ref } from 'vue'
import type { ClueHintsResponse } from '@/utils/types'

export interface PuzzleMemory {
  /** Whether the player asked to see this piece of the puzzle on show. */
  isShown: (key: string) => boolean
  show: (key: string) => void
  /** The extra hints that were fetched for a crossword clue, or the failure to fetch them. */
  clueHints: (clue: string) => ClueHintsResponse | undefined
  keepClueHints: (clue: string, answer: ClueHintsResponse) => void
  /** Forgets everything, for when the page moves to another game. */
  forget: () => void
}

const MEMORY: InjectionKey<PuzzleMemory> = Symbol('puzzle memory')

/** `puzzle` is the fingerprint of the puzzle on show, or an empty string while there is none. */
export function createPuzzleMemory(puzzle: Readonly<Ref<string>>): PuzzleMemory {
  const shown = reactive(new Set<string>())
  const hints = reactive(new Map<string, ClueHintsResponse>())
  const scoped = (key: string) => `${puzzle.value}|${key}`
  let last = ''

  function forget() {
    shown.clear()
    hints.clear()
    last = ''
  }

  // The fingerprint in every key already keeps puzzles apart. This only throws away what can't be used any more.
  // While the hints are loaded again there is no puzzle for a moment: what was uncovered stays, for when the same puzzle comes back.
  watch(puzzle, (id) => {
    if (!id || id === last) return
    forget()
    last = id
  }, { immediate: true, flush: 'sync' })

  return {
    isShown: key => shown.has(scoped(key)),
    show: (key) => { shown.add(scoped(key)) },
    clueHints: clue => hints.get(scoped(clue)),
    keepClueHints: (clue, answer) => { hints.set(scoped(clue), answer) },
    forget,
  }
}

export function providePuzzleMemory(puzzle: Readonly<Ref<string>>): PuzzleMemory {
  const memory = createPuzzleMemory(puzzle)
  provide(MEMORY, memory)
  return memory
}

export function usePuzzleMemory(): PuzzleMemory {
  const memory = inject(MEMORY)
  if (!memory) throw new Error('usePuzzleMemory needs providePuzzleMemory in a parent component')
  return memory
}
