<script setup lang="ts">
import AnswerTiles from '@/components/AnswerTiles.vue'
import SecretRow from '@/components/SecretRow.vue'
import type { WordlePuzzle } from '@/utils/types'

defineProps<{ puzzle: WordlePuzzle }>()
</script>

<template>
  <h3>Hints</h3>
  <template v-if="puzzle.hints.length">
    <SecretRow
      v-for="(hint, index) in puzzle.hints"
      :key="index"
      :reveal-key="`hint:${index}`"
      :label="`Hint ${index + 1}`"
      :text="hint"
    />
  </template>
  <p v-else class="muted">word.tips has no hints for this puzzle.</p>
  <h3>Answer</h3>
  <AnswerTiles reveal-key="answer" :word="puzzle.answer" />
  <p class="muted">Click a tile to show one letter.</p>
</template>
