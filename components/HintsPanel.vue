<script setup lang="ts">
// The panel itself: a head to drag it by, a warning when the hints may be another day's, and the game's hints.
import { computed, nextTick, onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import BeeHints from '@/components/games/BeeHints.vue'
import ConnectionsHints from '@/components/games/ConnectionsHints.vue'
import CrosswordHints from '@/components/games/CrosswordHints.vue'
import LetterBoxedHints from '@/components/games/LetterBoxedHints.vue'
import PipsHints from '@/components/games/PipsHints.vue'
import StrandsHints from '@/components/games/StrandsHints.vue'
import WordleHints from '@/components/games/WordleHints.vue'
import { game, pageUrl, shortDate } from '@/utils/games'
import type { GameId } from '@/utils/games'
import type { GameResponse, PuzzleView } from '@/utils/types'

export interface Position {
  left: number
  top: number
}

const props = defineProps<{
  gameId: GameId
  open: boolean
  /** The background script's last answer, or null while it is being asked. */
  response: GameResponse | null
  /** The puzzle on show, or null when word.tips has none for this page. */
  view: (PuzzleView & { match: boolean | null }) | null
  /** The day of the puzzle on the NYT page, when the page says so. */
  expected: string | null
  /** Whether the page's own puzzle is the one on show, when the page shows enough to tell. */
  pageMatch: boolean | null
  currentClue: string | null
  /** The panel is in a window of its own, not on the page. */
  popped: boolean
  /** The browser can give the panel a window of its own. */
  canPopOut: boolean
}>()

const emit = defineEmits<{
  close: []
  reload: []
  /** The player let go of the panel after dragging it. */
  moved: [position: Position]
  /** The player wants the panel in a window of its own, about as big as it is now. */
  popOut: [size: { width: number, height: number }]
  popIn: []
}>()

/** Where the player dragged the panel. Without it the panel sits in the bottom right corner. */
const position = defineModel<Position | null>('position', { required: true })

const panel = useTemplateRef('panel')
const body = useTemplateRef('body')

const subtitle = computed(() => {
  const puzzle = props.view?.puzzle
  if (!puzzle) return ''
  const number = 'number' in puzzle && puzzle.number ? `#${puzzle.number}` : ''
  return [number, puzzle.date ? shortDate(puzzle.date) : ''].filter(Boolean).join(' · ')
})

const warnings = computed(() => {
  const { response, view } = props
  if (!response?.ok || !view) return []
  const found: string[] = []
  if (props.pageMatch === false) {
    found.push(`These hints are for a different puzzle than the one on this page (word.tips has ${shortDate(view.puzzle.date)}).`)
  }
  else if (props.pageMatch !== true && view.match === false) {
    found.push(`These hints are for ${shortDate(view.puzzle.date)}. The puzzle on this page looks like ${shortDate(props.expected)}, and word.tips may not have it yet.`)
  }
  if (response.stale) found.push('Couldn\'t reach word.tips just now, so this is an older copy.')
  return found
})

/** The earliest day word.tips has, for when every puzzle it has is newer than the one on the page. */
const oldest = computed(() => {
  if (!props.response?.ok) return null
  return props.response.data.puzzles.map(puzzle => puzzle.date).filter(Boolean).sort()[0] ?? null
})

// ---------- dragging ----------

function place(left: number, top: number) {
  if (!panel.value) return
  // The head stays on screen, so the panel can always be dragged back.
  const maxLeft = Math.max(0, window.innerWidth - panel.value.offsetWidth)
  const maxTop = Math.max(0, window.innerHeight - 40)
  position.value = { left: Math.min(Math.max(0, left), maxLeft), top: Math.min(Math.max(0, top), maxTop) }
}

function keepOnScreen() {
  if (props.open && !props.popped && position.value) place(position.value.left, position.value.top)
}

let grip: { x: number, y: number } | null = null
/** Where the panel was when the drag began, to go back to if the drag takes it out of the page. */
let before: Position | null = null
/** The pointer is outside the browser window during a drag: letting go there pops the panel out. */
const leaving = ref(false)

/** The pointer has left the page. The pointer is captured, so its events keep coming while it is outside the window. */
function outside(event: PointerEvent) {
  return event.clientX < 0 || event.clientY < 0 || event.clientX > window.innerWidth || event.clientY > window.innerHeight
}

function startDrag(event: PointerEvent) {
  const head = event.currentTarget as HTMLElement
  if (props.popped || event.button !== 0 || (event.target as Element).closest('button') || !panel.value) return
  const box = panel.value.getBoundingClientRect()
  grip = { x: event.clientX - box.left, y: event.clientY - box.top }
  before = position.value
  try {
    head.setPointerCapture(event.pointerId)
  }
  catch {
    // The pointer is already gone. The drag still follows the events that reach the head.
  }
}

function drag(event: PointerEvent) {
  if (!grip) return
  place(event.clientX - grip.x, event.clientY - grip.y)
  leaving.value = props.canPopOut && outside(event)
}

function popOut() {
  const box = panel.value?.getBoundingClientRect()
  emit('popOut', { width: Math.round(box?.width ?? 348), height: Math.round(Math.max(320, box?.height ?? 640)) })
}

function endDrag(event: PointerEvent) {
  if (!grip) return
  grip = null
  const popping = leaving.value && event.type === 'pointerup'
  leaving.value = false
  if (popping) {
    // The panel stopped at the edge of the page. Back on the page later, it goes where it was before this drag.
    position.value = before
    popOut()
    return
  }
  if (position.value) emit('moved', position.value)
}

watch(() => props.open, async (open) => {
  if (!open) return
  await nextTick()
  keepOnScreen()
})

onMounted(() => window.addEventListener('resize', keepOnScreen))
onUnmounted(() => window.removeEventListener('resize', keepOnScreen))

// ---------- following the crossword ----------

// When the player selects another clue on the board, bring that clue to the top of the panel.
watch(() => props.currentClue, async (id) => {
  if (!id) return
  await nextTick()
  const row = body.value?.querySelector<HTMLElement>(`[data-clue="${CSS.escape(id)}"]`)
  if (row && body.value) body.value.scrollTop = Math.max(0, row.offsetTop - body.value.offsetTop - 8)
})
</script>

<template>
  <section
    v-show="open"
    ref="panel"
    class="panel"
    :class="{ popped, leaving }"
    aria-label="Hints from word.tips"
    :style="position && !popped ? { left: `${position.left}px`, top: `${position.top}px`, right: 'auto', bottom: 'auto' } : undefined"
  >
    <div class="head" @pointerdown="startDrag" @pointermove="drag" @pointerup="endDrag" @pointercancel="endDrag">
      <div class="head-text">
        <div class="title">{{ game(gameId).label }}</div>
        <div class="sub">{{ subtitle }}</div>
      </div>
      <button class="icon-btn" type="button" aria-label="Reload hints" title="Reload hints" @click="emit('reload')">↻</button>
      <button
        v-if="popped"
        class="icon-btn"
        type="button"
        aria-label="Put the hints back on the page"
        title="Put back on the page"
        @click="emit('popIn')"
      >↙</button>
      <button
        v-else-if="canPopOut"
        class="icon-btn"
        type="button"
        aria-label="Open the hints in a window of their own"
        title="Open in a window of its own, to drag anywhere"
        @click="popOut"
      >↗</button>
      <button class="icon-btn" type="button" aria-label="Close hints" title="Close" @click="emit('close')">×</button>
    </div>

    <p v-if="warnings.length" class="warn" role="status">{{ warnings.join(' ') }}</p>

    <div ref="body" class="body">
      <p v-if="!response" class="muted">Loading hints…</p>
      <template v-else-if="!response.ok">
        <p>Couldn't load hints from word.tips.</p>
        <p class="muted">{{ response.error }}</p>
        <button class="btn" type="button" @click="emit('reload')">Try again</button>
      </template>
      <p v-else-if="!view">
        This page shows the puzzle for {{ shortDate(expected) }}, and word.tips only has {{ shortDate(oldest) }} for this game.
      </p>
      <WordleHints v-else-if="view.kind === 'wordle'" :puzzle="view.puzzle" />
      <ConnectionsHints v-else-if="view.kind === 'connections'" :puzzle="view.puzzle" />
      <StrandsHints v-else-if="view.kind === 'strands'" :puzzle="view.puzzle" />
      <CrosswordHints
        v-else-if="view.kind === 'crossword'"
        :puzzle="view.puzzle"
        :game-id="gameId"
        :current-clue="currentClue"
      />
      <BeeHints v-else-if="view.kind === 'bee'" :puzzle="view.puzzle" />
      <LetterBoxedHints v-else-if="view.kind === 'letterboxed'" :puzzle="view.puzzle" />
      <PipsHints v-else-if="view.kind === 'pips'" :puzzle="view.puzzle" />
    </div>

    <div class="foot">
      <span>Hints from word.tips</span>
      <a :href="pageUrl(gameId)" target="_blank" rel="noopener noreferrer">Open on word.tips</a>
    </div>
  </section>
</template>
