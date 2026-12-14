<script setup lang="ts">
// The solved board. A click on a square shows the domino that covers it.
import { computed } from 'vue'
import { usePuzzleMemory } from '@/composables/puzzleMemory'
import type { PipsBoard, PipsLevel } from '@/utils/types'

const props = defineProps<{
  level: PipsLevel
  board: PipsBoard
}>()

/** Where the other half of a domino is, as rows and columns from this half. */
const PARTNER: Record<string, [number, number]> = { R: [0, 1], L: [0, -1], D: [1, 0], U: [-1, 0] }
const TINTS = ['#f6c1c1', '#bfe3c0', '#bcd4f6', '#f6e3a8', '#dcc4f0', '#f6cfa6', '#b8e6e1', '#e8c0d8']

const memory = usePuzzleMemory()
const allKey = computed(() => `pips:${props.level}`)
const all = computed(() => memory.isShown(allKey.value))
const columns = computed(() => props.board.width || props.board.values[0]?.length || 0)

const squares = computed(() => props.board.values.flatMap((line, row) => line.map((value, column) => {
  const direction = props.board.directions[row]?.[column] ?? null
  const [rows, cols] = (direction && PARTNER[direction]) || [0, 0]
  // Both halves of a domino get the same key, so a click on either shows both.
  const halves = [`${row},${column}`, `${row + rows},${column + cols}`].sort()
  const tint = props.board.colors[row]?.[column] ?? null
  return {
    id: `${row},${column}`,
    row,
    column,
    value,
    key: `${allKey.value}:${halves.join('|')}`,
    join: direction && PARTNER[direction] ? `join-${direction}` : null,
    label: props.board.labels[row]?.[column] ?? null,
    // The tints are light in both themes, so the number on them is always dark.
    style: tint == null ? undefined : { '--tint': TINTS[tint % TINTS.length], 'color': '#121212' },
  }
})))

const shown = (key: string) => all.value || memory.isShown(key)
</script>

<template>
  <div>
    <div class="pips" :style="{ gridTemplateColumns: `repeat(${columns}, 34px)` }">
      <template v-for="square in squares" :key="square.id">
        <span v-if="square.value == null" />
        <button
          v-else
          class="pip"
          :class="shown(square.key) && square.join"
          type="button"
          :style="square.style"
          :disabled="shown(square.key)"
          :aria-label="shown(square.key) ? String(square.value) : `Show the domino on row ${square.row + 1}, column ${square.column + 1}`"
          @click="memory.show(square.key)"
        >{{ shown(square.key) ? square.value : '' }}<span v-if="square.label" class="pip-label">{{ square.label }}</span></button>
      </template>
    </div>
    <button v-if="!all" class="btn" type="button" @click="memory.show(allKey)">Show the whole board</button>
    <p class="muted">Click a square to show the domino on it. Numbers are pip counts.</p>
  </div>
</template>
