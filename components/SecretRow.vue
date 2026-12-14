<script setup lang="ts">
// A labelled line whose value stays hidden until "Show" is clicked.
import { usePuzzleMemory } from '@/composables/puzzleMemory'

defineProps<{
  revealKey: string
  label: string
  text: string
}>()

const memory = usePuzzleMemory()
</script>

<template>
  <div class="row">
    <span class="row-label">{{ label }}</span>
    <span v-if="memory.isShown(revealKey)" class="row-value">{{ text }}</span>
    <button v-else class="btn" type="button" :aria-label="`Show ${label}`" @click="memory.show(revealKey)">
      Show
    </button>
  </div>
</template>
