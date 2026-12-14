<script setup lang="ts">
import AnswerTiles from '@/components/AnswerTiles.vue'
import SecretRow from '@/components/SecretRow.vue'
import type { StrandsPuzzle } from '@/utils/types'

defineProps<{ puzzle: StrandsPuzzle }>()
</script>

<template>
  <div class="row">
    <span class="row-label">Theme</span>
    <span class="row-value">{{ puzzle.clue }}</span>
  </div>
  <SecretRow v-if="puzzle.hint" reveal-key="hint" label="Hint" :text="puzzle.hint" />
  <h3>Spangram</h3>
  <AnswerTiles reveal-key="spangram" :word="puzzle.spangram" />
  <h3>Theme words ({{ puzzle.answers.length }})</h3>
  <AnswerTiles v-for="(word, index) in puzzle.answers" :key="index" :reveal-key="`word:${index}`" :word="word" />
</template>
