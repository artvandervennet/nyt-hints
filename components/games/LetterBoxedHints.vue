<script setup lang="ts">
import { computed } from 'vue'
import AnswerTiles from '@/components/AnswerTiles.vue'
import SecretList from '@/components/SecretList.vue'
import type { LetterBoxedPuzzle } from '@/utils/types'

const props = defineProps<{ puzzle: LetterBoxedPuzzle }>()

const HEADINGS = ['Other two-word solutions', 'Three-word solutions']

const others = computed(() => {
  const ours = props.puzzle.ourSolution.join(' ')
  return props.puzzle.others
    .map((solutions, index) => ({
      index,
      heading: HEADINGS[index] ?? 'More solutions',
      // NYT's own solution is one of the two-word ones, and it is shown above already.
      solutions: index === 0 ? solutions.filter(solution => solution !== ours) : solutions,
    }))
    .filter(group => group.solutions.length)
})
</script>

<template>
  <p><span class="letters">{{ puzzle.sides.join(' · ') }}</span></p>
  <h3>NYT's solution</h3>
  <AnswerTiles v-for="(word, index) in puzzle.ourSolution" :key="index" :reveal-key="`ours:${index}`" :word="word" />
  <template v-for="group in others" :key="group.index">
    <h3>{{ group.heading }}</h3>
    <SecretList :reveal-key="`others:${group.index}`" :label="`Show ${group.solutions.length}`" :items="group.solutions" />
  </template>
</template>
