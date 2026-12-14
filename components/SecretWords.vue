<script setup lang="ts">
// A row of hidden words, each shown by a click of its own.
import { usePuzzleMemory } from '@/composables/puzzleMemory'

defineProps<{
  revealKey: string
  label: string
  words: string[]
}>()

const memory = usePuzzleMemory()
</script>

<template>
  <div class="row">
    <span class="row-label">{{ label }}</span>
    <span class="row-value chips">
      <button
        v-for="(word, index) in words"
        :key="index"
        class="chip word"
        :class="{ shown: memory.isShown(`${revealKey}:${index}`) }"
        type="button"
        :disabled="memory.isShown(`${revealKey}:${index}`)"
        :aria-label="memory.isShown(`${revealKey}:${index}`) ? word : `Show word ${index + 1}`"
        @click="memory.show(`${revealKey}:${index}`)"
      >{{ memory.isShown(`${revealKey}:${index}`) ? word : `Word ${index + 1}` }}</button>
    </span>
  </div>
</template>
