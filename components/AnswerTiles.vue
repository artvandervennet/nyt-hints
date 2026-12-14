<script setup lang="ts">
// An answer as blank tiles. A click on a tile shows that letter, and "Show" shows them all.
import { computed } from 'vue'
import { usePuzzleMemory } from '@/composables/puzzleMemory'

const props = defineProps<{
  revealKey: string
  word: string
  label?: string
}>()

const memory = usePuzzleMemory()
const all = computed(() => memory.isShown(props.revealKey))

const tiles = computed(() => {
  let position = 0
  return Array.from(props.word, (char, index) => {
    // A space or a hyphen in an answer is no secret, and gets no tile.
    const letter = /[A-Z0-9]/i.test(char)
    if (letter) position += 1
    return { char, index, letter, position }
  })
})

const shown = (index: number) => all.value || memory.isShown(`${props.revealKey}:${index}`)
</script>

<template>
  <div class="answer">
    <span v-if="label" class="row-label">{{ label }}</span>
    <span class="tiles">
      <template v-for="tile in tiles" :key="tile.index">
        <span v-if="!tile.letter" class="tile-gap">{{ tile.char.trim() }}</span>
        <button
          v-else
          class="tile"
          :class="{ shown: shown(tile.index) }"
          type="button"
          :disabled="shown(tile.index)"
          :aria-label="shown(tile.index) ? tile.char : `Show letter ${tile.position}`"
          @click="memory.show(`${revealKey}:${tile.index}`)"
        >{{ shown(tile.index) ? tile.char : '' }}</button>
      </template>
    </span>
    <button v-if="!all" class="btn" type="button" aria-label="Show the whole answer" @click="memory.show(revealKey)">
      Show
    </button>
    <slot />
  </div>
</template>
