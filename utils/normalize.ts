// Turns a decoded word.tips page into the small object the panel shows, with today's puzzle first.
// A word.tips page also carries years of past answers and the page's furniture. None of that is kept.
// Nothing here trusts the page's shape: every field is read as unknown and checked.

import { game, isoDate } from './games'
import type { GameId } from './games'
import type {
  BeePuzzle,
  ClueHint,
  ConnectionsGroup,
  ConnectionsPuzzle,
  CrosswordPuzzle,
  GameData,
  LetterBoxedPuzzle,
  PipsBoard,
  PipsLevel,
  PipsPuzzle,
  StrandsPuzzle,
  WordlePuzzle,
} from './types'

type Fields = Record<string, unknown>

const isObject = (v: unknown): v is Fields => !!v && typeof v === 'object'
const fields = (v: unknown): Fields => (isObject(v) ? v : {})
const str = (v: unknown): string => (typeof v === 'string' ? v : v == null ? '' : String(v))
const upper = (v: unknown): string => str(v).toUpperCase()
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const text = (v: unknown): string | null => (v == null || v === '' ? null : str(v))
const grid = <T>(v: unknown, cell: (value: unknown) => T): T[][] => list(v).map(row => list(row).map(cell))

// The page's own data sits in a different node from page to page, so look for the node that has the field the game needs.
function nodeWith(nodes: unknown[], test: (node: Fields) => unknown): Fields {
  const node = nodes.find((n): n is Fields => isObject(n) && !!test(n))
  if (!node) throw new Error('word.tips changed its data format for this game')
  return node
}

function group(value: unknown): ConnectionsGroup {
  const g = fields(value)
  return { name: str(g.name), hint: str(g.hint), words: list(g.words).map(upper) }
}

function connectionsPuzzle(value: unknown, date?: unknown): ConnectionsPuzzle {
  const p = fields(value)
  return { date: isoDate(date || p.date), number: num(p.number), groups: list(p.groups).map(group) }
}

function wordle(nodes: unknown[]): WordlePuzzle[] {
  const node = nodeWith(nodes, n => Array.isArray(n.solutions))
  return list(node.solutions).map(fields).map(s => ({
    date: isoDate(s.date),
    number: num(s.number),
    answer: upper(s.answer),
    hints: list(s.hints)
      .map(fields)
      .sort((a, b) => (num(a.number) ?? 0) - (num(b.number) ?? 0))
      .map(h => str(h.value))
      .filter(Boolean),
  }))
}

function connections(nodes: unknown[]): ConnectionsPuzzle[] {
  const node = nodeWith(nodes, n => isObject(n.solutions))
  const sol = fields(node.solutions)
  // The main game has one puzzle plus an archive by month. The Sports Edition has { today, yesterday }.
  if (Array.isArray(sol.groups)) {
    const past = isObject(node.pastSolutions) ? Object.values(node.pastSolutions).flatMap(list) : []
    return [connectionsPuzzle(sol, node.puzzleDate), ...past.slice(0, 3).map(p => connectionsPuzzle(p))]
  }
  return ['today', 'yesterday'].filter(day => sol[day]).map(day => connectionsPuzzle(sol[day]))
}

function strands(nodes: unknown[]): StrandsPuzzle[] {
  const node = nodeWith(nodes, n => fields(n.solutions).today)
  const sol = fields(node.solutions)
  return ['today', 'tomorrow', 'yesterday', 'ereyesterday'].filter(day => sol[day]).map((day) => {
    const s = fields(sol[day])
    return {
      date: isoDate(s.date),
      number: num(s.number),
      clue: str(s.clue),
      hint: str(s.hint),
      spangram: upper(s.spangram),
      answers: list(s.answers).map(upper),
    }
  })
}

function crossword(nodes: unknown[]): CrosswordPuzzle[] {
  const node = nodeWith(nodes, n => Array.isArray(n.clues))
  return [{
    date: isoDate(node.date),
    clues: list(node.clues).map(fields).map(c => ({
      num: num(c.num),
      dir: upper(c.direction).startsWith('D') ? 'D' : 'A',
      clue: str(c.clue),
      slug: str(c.slug),
      word: upper(c.word),
    })),
  }]
}

function bee(nodes: unknown[]): BeePuzzle[] {
  const node = nodeWith(nodes, n => Array.isArray(fields(n.bee).answers))
  const puzzle = fields(node.bee)
  return [{
    date: isoDate(puzzle.printDate),
    center: upper(puzzle.centerLetter),
    outer: list(puzzle.outerLetters).map(upper),
    pangrams: list(puzzle.pangrams).map(upper),
    answers: [...new Set(list(puzzle.answers).map(upper))].sort(),
  }]
}

function letterboxed(nodes: unknown[]): LetterBoxedPuzzle[] {
  const node = nodeWith(nodes, n => Array.isArray(n.sides))
  return [{
    date: isoDate(node.breadcrumbLabel),
    sides: list(node.sides).map(upper),
    ourSolution: list(node.ourSolution).map(upper),
    others: list(node.solutionsByLength).map(byLength => list(fields(byLength).solutions).slice(0, 40).map(upper)),
  }]
}

const PIPS_LEVELS: PipsLevel[] = ['easy', 'medium', 'hard']

function pips(nodes: unknown[]): PipsPuzzle[] {
  const node = nodeWith(nodes, n => fields(n.solutions).easy)
  const sol = fields(node.solutions)
  const levels: Partial<Record<PipsLevel, PipsBoard>> = {}
  for (const level of PIPS_LEVELS) {
    const board = fields(sol[level])
    if (!Array.isArray(board.values)) continue
    levels[level] = {
      width: num(board.width),
      height: num(board.height),
      values: grid(board.values, num),
      directions: grid(board.directions, text),
      colors: grid(board.colors, num),
      labels: grid(board.labels, text),
    }
  }
  return [{ date: isoDate(sol.date), levels }]
}

function read(id: GameId, nodes: unknown[]): GameData {
  switch (game(id).kind) {
    case 'wordle': return { kind: 'wordle', puzzles: wordle(nodes) }
    case 'connections': return { kind: 'connections', puzzles: connections(nodes) }
    case 'strands': return { kind: 'strands', puzzles: strands(nodes) }
    case 'crossword': return { kind: 'crossword', puzzles: crossword(nodes) }
    case 'bee': return { kind: 'bee', puzzles: bee(nodes) }
    case 'letterboxed': return { kind: 'letterboxed', puzzles: letterboxed(nodes) }
    case 'pips': return { kind: 'pips', puzzles: pips(nodes) }
  }
}

export function normalize(id: GameId, nodes: unknown[]): GameData {
  const data = read(id, nodes)
  if (!data.puzzles.length) throw new Error('word.tips has no puzzle for this game')
  return data
}

// The hints on a crossword clue's own page, weakest first.
const HINT_ORDER = ['meaning', 'similar to', 'another clue', 'anagram']

export function normalizeClueHints(nodes: unknown[]): ClueHint[] {
  const node = nodeWith(nodes, n => Array.isArray(n.hints))
  const rank = (type: string) => {
    const at = HINT_ORDER.indexOf(type)
    return at < 0 ? HINT_ORDER.length : at
  }
  return list(node.hints)
    .map(fields)
    .map(h => ({ type: str(h.type).toLowerCase(), hint: str(h.hint) }))
    .filter(h => h.hint)
    .sort((a, b) => rank(a.type) - rank(b.type))
}
