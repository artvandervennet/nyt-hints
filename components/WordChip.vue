<script setup lang="ts">
// A word as dots. The first click shows its first two letters, the second the word.
import { computed } from 'vue'
import { usePuzzleMemory } from '@/composables/puzzleMemory'

const props = defineProps<{
  revealKey: string
  word: string
  pangram?: boolean
}>()

const memory = usePuzzleMemory()
const full = computed(() => memory.isShown(props.revealKey))
const started = computed(() => memory.isShown(`${props.revealKey}:start`))
const start = computed(() => props.word.slice(0, 2))
const dots = (count: number) => '•'.repeat(Math.max(0, count))

const text = computed(() => {
  if (full.value) return props.word
  return started.value ? start.value + dots(props.word.length - 2) : dots(props.word.length)
})

const label = computed(() => {
  if (full.value) return props.word
  return started.value
    ? `${props.word.length} letters, starts with ${start.value}. Show the word`
    : `${props.word.length} letters. Show the first two letters`
})
</script>

<template>
  <button
    class="chip"
    :class="{ pangram, shown: full }"
    type="button"
    :disabled="full"
    :aria-label="label"
    @click="memory.show(started ? revealKey : `${revealKey}:start`)"
  >{{ text }}</button>
</template>
