<script setup lang="ts">
// A list that stays hidden behind one button.
import { usePuzzleMemory } from '@/composables/puzzleMemory'

defineProps<{
  revealKey: string
  label: string
  items: string[]
}>()

const memory = usePuzzleMemory()
</script>

<template>
  <div>
    <ul v-if="memory.isShown(revealKey)" class="list">
      <li v-for="(item, index) in items" :key="index">{{ item }}</li>
    </ul>
    <button v-else class="btn" type="button" @click="memory.show(revealKey)">{{ label }}</button>
  </div>
</template>
