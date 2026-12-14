<script setup lang="ts">
import { computed } from 'vue'
import WordChip from '@/components/WordChip.vue'
import type { BeePuzzle } from '@/utils/types'

const props = defineProps<{ puzzle: BeePuzzle }>()

/** The words that aren't pangrams, shortest first. */
const byLength = computed(() => {
  const pangrams = new Set(props.puzzle.pangrams)
  const groups = new Map<number, string[]>()
  for (const word of props.puzzle.answers) {
    if (pangrams.has(word)) continue
    const group = groups.get(word.length)
    if (group) group.push(word)
    else groups.set(word.length, [word])
  }
  return [...groups].sort(([a], [b]) => a - b).map(([length, words]) => ({ length, words }))
})
</script>

<template>
  <p>
    <span class="letters">{{ puzzle.center }}</span> + <span class="letters">{{ puzzle.outer.join('') }}</span>
    <span class="muted"> · {{ puzzle.answers.length }} words</span>
  </p>
  <p class="muted">Click a word once for its first two letters, twice for the word.</p>
  <h3>Pangrams ({{ puzzle.pangrams.length }})</h3>
  <div class="chips">
    <WordChip v-for="word in puzzle.pangrams" :key="word" :reveal-key="`bee:${word}`" :word="word" pangram />
  </div>
  <template v-for="group in byLength" :key="group.length">
    <h3>{{ group.length }} letters ({{ group.words.length }})</h3>
    <div class="chips">
      <WordChip v-for="word in group.words" :key="word" :reveal-key="`bee:${word}`" :word="word" />
    </div>
  </template>
</template>
