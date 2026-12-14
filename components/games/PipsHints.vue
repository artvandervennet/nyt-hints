<script setup lang="ts">
import { computed, ref } from 'vue'
import PipsBoard from '@/components/PipsBoard.vue'
import TabBar from '@/components/TabBar.vue'
import type { PipsLevel, PipsPuzzle } from '@/utils/types'

const props = defineProps<{ puzzle: PipsPuzzle }>()

const LABELS: Record<PipsLevel, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' }

const levels = computed(() => (Object.keys(LABELS) as PipsLevel[]).filter(level => props.puzzle.levels[level]))
const picked = ref<PipsLevel>('easy')
/** The level on show: the picked one, or the first one word.tips has when it has no board for that. */
const level = computed(() => (props.puzzle.levels[picked.value] ? picked.value : levels.value[0]))
const board = computed(() => level.value && props.puzzle.levels[level.value])
</script>

<template>
  <template v-if="level && board">
    <TabBar
      :model-value="level"
      :options="levels.map(value => ({ value, label: LABELS[value] }))"
      @update:model-value="picked = $event"
    />
    <PipsBoard :level="level" :board="board" />
  </template>
  <p v-else class="muted">word.tips has no solution for this puzzle.</p>
</template>
