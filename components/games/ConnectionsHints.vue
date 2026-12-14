<script setup lang="ts">
import SecretRow from '@/components/SecretRow.vue'
import SecretWords from '@/components/SecretWords.vue'
import type { ConnectionsPuzzle } from '@/utils/types'

defineProps<{ puzzle: ConnectionsPuzzle }>()

// word.tips lists the groups in NYT's own order, from the easiest colour to the hardest.
const COLOURS = [
  { name: 'Yellow', swatch: '#f9df6d' },
  { name: 'Green', swatch: '#a0c35a' },
  { name: 'Blue', swatch: '#b0c4ef' },
  { name: 'Purple', swatch: '#ba81c5' },
]
</script>

<template>
  <div
    v-for="(group, index) in puzzle.groups"
    :key="index"
    class="group"
    :style="COLOURS[index] && { '--swatch': COLOURS[index].swatch }"
  >
    <div class="group-name">{{ COLOURS[index]?.name ?? `Group ${index + 1}` }}</div>
    <SecretRow v-if="group.hint" :reveal-key="`g${index}:hint`" label="Hint" :text="group.hint" />
    <SecretRow :reveal-key="`g${index}:name`" label="Category" :text="group.name" />
    <SecretWords :reveal-key="`g${index}:word`" label="Words" :words="group.words" />
  </div>
</template>
