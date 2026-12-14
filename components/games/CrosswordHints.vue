<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import ClueRow from '@/components/ClueRow.vue'
import TabBar from '@/components/TabBar.vue'
import type { GameId } from '@/utils/games'
import { clueId } from '@/utils/page'
import type { CrosswordPuzzle, Direction } from '@/utils/types'

const props = defineProps<{
  puzzle: CrosswordPuzzle
  gameId: GameId
  /** The clue the player has selected on the board, as "6D", or null. */
  currentClue: string | null
}>()

const TABS: { value: Direction, label: string }[] = [
  { value: 'A', label: 'Across' },
  { value: 'D', label: 'Down' },
]

const direction = ref<Direction>('A')
const clues = computed(() => props.puzzle.clues.filter(clue => clue.dir === direction.value))

// The panel follows the board: when the player selects a clue, show the list that clue is in.
watch(() => props.currentClue, (id) => {
  const clue = id && props.puzzle.clues.find(candidate => clueId(candidate) === id)
  if (clue) direction.value = clue.dir
}, { immediate: true })
</script>

<template>
  <TabBar v-model="direction" :options="TABS" />
  <template v-if="clues.length">
    <ClueRow
      v-for="clue in clues"
      :key="clueId(clue)"
      :clue="clue"
      :game-id="gameId"
      :current="clueId(clue) === currentClue"
    />
  </template>
  <p v-else class="muted">No clues in this direction.</p>
</template>
