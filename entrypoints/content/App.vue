<script setup lang="ts">
// Works out which game the NYT page is, asks the background script for that game's hints, and shows them in the panel.
import { computed, inject, onMounted, onUnmounted, ref, shallowRef } from 'vue'
import { browser } from 'wxt/browser'
import HintsPanel from '@/components/HintsPanel.vue'
import type { Position } from '@/components/HintsPanel.vue'
import { PAGE_ROOT, usePopOut } from '@/composables/popOut'
import { providePuzzleMemory } from '@/composables/puzzleMemory'
import { game, gameForPath, pickPuzzle, puzzleId } from '@/utils/games'
import type { GameId } from '@/utils/games'
import { getGame } from '@/utils/messages'
import { clueId, contentMatches, expectedDate, selectedClue } from '@/utils/page'
import type { GameResponse, Puzzle, PuzzleView } from '@/utils/types'

/** NYT's pages change game, date and selected clue without loading a new page, so the page is read again this often. */
const POLL_MS = 800

const gameId = ref<GameId | null>(null)
const open = ref(false)
const loading = ref(false)
const response = shallowRef<GameResponse | null>(null)
const expected = ref<string | null>(null)
const pageMatch = ref<boolean | null>(null)
const currentClue = ref<string | null>(null)
const position = ref<Position | null>(null)

const view = computed(() => {
  if (!response.value?.ok) return null
  const { kind, puzzles } = response.value.data
  const picked = pickPuzzle<Puzzle>(puzzles, expected.value)
  // `kind` and the puzzle come from the same answer, which the union can't express once they are taken apart.
  return picked && ({ kind, puzzle: picked.puzzle, match: picked.match } as PuzzleView & { match: boolean | null })
})

const root = inject(PAGE_ROOT)!
// Closing the window closes the panel. The button in it that puts the panel back leaves it open on the page.
const popOut = usePopOut(root, (toPage) => {
  if (!toPage) setOpen(false)
})

const memory = providePuzzleMemory(computed(() => (view.value ? puzzleId(view.value.puzzle) : '')))

/** Reads from the NYT page what can change while it stays open: whether it shows the same puzzle, and the selected clue. */
function readPage() {
  const shown = view.value
  pageMatch.value = shown ? contentMatches(shown.puzzle) : null
  const clue = shown?.kind === 'crossword' ? selectedClue(shown.puzzle.clues) : null
  currentClue.value = clue && clueId(clue)
}

async function load(force: boolean) {
  const id = gameId.value
  if (!id) return
  loading.value = true
  expected.value = expectedDate(id)
  if (force) response.value = null
  const answer = await getGame(id, expected.value, force)
  // The page moved to another game while the hints were on their way.
  if (id !== gameId.value) return
  response.value = answer
  loading.value = false
  readPage()
}

function switchGame(id: GameId | null) {
  // On a page that is no game there is nothing to show in the window either.
  if (!id) popOut.close(true)
  gameId.value = id
  response.value = null
  loading.value = false
  expected.value = null
  pageMatch.value = null
  currentClue.value = null
  memory.forget()
  if (id && open.value) load(false)
}

function setOpen(value: boolean) {
  open.value = value
  browser.storage.local.set({ 'ui:open': value }).catch(() => {})
  if (value && !response.value && !loading.value) load(false)
}

function close() {
  popOut.close(false)
  setOpen(false)
}

function openWindow(size: { width: number, height: number }) {
  if (gameId.value) void popOut.open(size, `${game(gameId.value).label} hints`)
}

function savePosition({ left, top }: Position) {
  // A plain copy: the browser can't store the reactive object Vue wraps around it.
  browser.storage.local.set({ 'ui:pos': { left, top } }).catch(() => {})
}

function tick() {
  const id = gameForPath(location.pathname)
  if (id !== gameId.value) return switchGame(id)
  if (!id || !open.value || loading.value) return
  // The crossword's date arrives after the page loads, and a game left open overnight rolls over to the next day.
  if (expectedDate(id) !== expected.value) return void load(false)
  readPage()
}

let timer: ReturnType<typeof setInterval> | undefined

onMounted(async () => {
  let saved: Record<string, unknown> = {}
  try {
    saved = await browser.storage.local.get(['ui:open', 'ui:pos'])
  }
  catch {
    // Without the saved place the panel starts closed, in its corner.
  }
  switchGame(gameForPath(location.pathname))
  const place = saved['ui:pos'] as Partial<Position> | undefined
  if (place && Number.isFinite(place.left) && Number.isFinite(place.top)) {
    position.value = { left: place.left!, top: place.top! }
  }
  if (saved['ui:open'] && gameId.value) setOpen(true)
  timer = setInterval(tick, POLL_MS)
})

onUnmounted(() => clearInterval(timer))
</script>

<template>
  <template v-if="gameId">
    <button v-show="!open" class="launcher" type="button" aria-label="Show hints for this puzzle" @click="setOpen(true)">
      Hints
    </button>
    <Teleport :to="popOut.target.value ?? root.container" :disabled="!popOut.target.value">
      <HintsPanel
        v-model:position="position"
        :game-id="gameId"
        :open="open"
        :response="response"
        :view="view"
        :expected="expected"
        :page-match="pageMatch"
        :current-clue="currentClue"
        :popped="!!popOut.target.value"
        :can-pop-out="popOut.supported"
        @close="close"
        @reload="load(true)"
        @moved="savePosition"
        @pop-out="openWindow"
        @pop-in="popOut.close(true)"
      />
    </Teleport>
  </template>
</template>
