// The shapes the panel works with. word.tips' own pages hold much more; normalize.ts keeps only these fields.

export type GameKind = 'wordle' | 'connections' | 'strands' | 'crossword' | 'bee' | 'letterboxed' | 'pips'

interface Dated {
  /** The day the puzzle is for, as 2026-12-14, when word.tips says so. */
  date: string | null
}

export interface WordlePuzzle extends Dated {
  number: number | null
  answer: string
  hints: string[]
}

export interface ConnectionsGroup {
  name: string
  hint: string
  words: string[]
}

export interface ConnectionsPuzzle extends Dated {
  number: number | null
  groups: ConnectionsGroup[]
}

export interface StrandsPuzzle extends Dated {
  number: number | null
  clue: string
  hint: string
  spangram: string
  answers: string[]
}

export type Direction = 'A' | 'D'

export interface Clue {
  num: number | null
  dir: Direction
  clue: string
  /** The name of the clue's own page on word.tips, which has its extra hints. */
  slug: string
  word: string
}

export interface CrosswordPuzzle extends Dated {
  clues: Clue[]
}

export interface BeePuzzle extends Dated {
  center: string
  outer: string[]
  pangrams: string[]
  answers: string[]
}

export interface LetterBoxedPuzzle extends Dated {
  sides: string[]
  ourSolution: string[]
  /** Other solutions, grouped by how many words they take. */
  others: string[][]
}

export type PipsLevel = 'easy' | 'medium' | 'hard'

/** A solved Pips board as rows of squares. A square without a domino is null in every grid. */
export interface PipsBoard {
  width: number | null
  height: number | null
  /** The pip count on each square. */
  values: (number | null)[][]
  /** Where the other half of the square's domino is: R, L, D or U. */
  directions: (string | null)[][]
  /** The region each square is in, as a number. */
  colors: (number | null)[][]
  /** The rule of a region, on one of its squares: ">3", "=". */
  labels: (string | null)[][]
}

export interface PipsPuzzle extends Dated {
  levels: Partial<Record<PipsLevel, PipsBoard>>
}

export interface PuzzleByKind {
  wordle: WordlePuzzle
  connections: ConnectionsPuzzle
  strands: StrandsPuzzle
  crossword: CrosswordPuzzle
  bee: BeePuzzle
  letterboxed: LetterBoxedPuzzle
  pips: PipsPuzzle
}

export type Puzzle = PuzzleByKind[GameKind]

/** What word.tips has for one game: the kind says which puzzles these are. Today's comes first. */
export type GameData = { [K in GameKind]: { kind: K, puzzles: PuzzleByKind[K][] } }[GameKind]

/** One puzzle with its kind, so a template can tell which fields it has. */
export type PuzzleView = { [K in GameKind]: { kind: K, puzzle: PuzzleByKind[K] } }[GameKind]

export interface ClueHint {
  type: string
  hint: string
}

// What the content script asks the background script, and what it gets back.

export type Message =
  | { type: 'getGame', game: string, wantDate: string | null, force: boolean }
  | { type: 'getClueHints', game: string, slug: string }

export interface Failure {
  ok: false
  error: string
}

export type GameResponse =
  | { ok: true, data: GameData, fetchedAt: number, stale?: boolean, error?: string }
  | Failure

export type ClueHintsResponse = { ok: true, hints: ClueHint[] } | Failure
