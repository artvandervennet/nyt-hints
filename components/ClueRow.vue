<script setup lang="ts">
// One crossword clue: its answer as tiles, and the extra hints from the clue's own page on word.tips, fetched when asked for.
import { computed, ref } from 'vue'
import AnswerTiles from '@/components/AnswerTiles.vue'
import SecretRow from '@/components/SecretRow.vue'
import { usePuzzleMemory } from '@/composables/puzzleMemory'
import type { GameId } from '@/utils/games'
import { getClueHints } from '@/utils/messages'
import { clueId } from '@/utils/page'
import type { Clue } from '@/utils/types'

const props = defineProps<{
  clue: Clue
  gameId: GameId
  /** The player has this clue selected on the board. */
  current: boolean
}>()

const memory = usePuzzleMemory()
const id = computed(() => clueId(props.clue))
const hints = computed(() => memory.clueHints(id.value))
const busy = ref(false)

async function load() {
  busy.value = true
  // The row can be gone by the time the answer is here, so the answer goes in the memory and not in this component.
  memory.keepClueHints(id.value, await getClueHints(props.gameId, props.clue.slug))
  busy.value = false
}

const capitalise = (text: string) => (text ? text[0]!.toUpperCase() + text.slice(1) : text)
</script>

<template>
  <div class="clue" :class="{ current }" :data-clue="id">
    <p class="clue-text"><span class="clue-num">{{ id }}</span>{{ clue.clue }}</p>
    <AnswerTiles :reveal-key="`clue:${id}`" :word="clue.word">
      <button v-if="!hints?.ok" class="btn" type="button" :disabled="busy" @click="load">
        {{ busy ? 'Loading…' : hints ? 'Try again' : 'Hints' }}
      </button>
    </AnswerTiles>
    <div class="clue-hints">
      <template v-if="hints && !busy">
        <p v-if="!hints.ok" class="muted">Couldn't load hints: {{ hints.error }}</p>
        <p v-else-if="!hints.hints.length" class="muted">word.tips has no extra hints for this clue.</p>
        <template v-else>
          <SecretRow
            v-for="(hint, index) in hints.hints"
            :key="index"
            :reveal-key="`clue:${id}:hint:${index}`"
            :label="capitalise(hint.type) || 'Hint'"
            :text="hint.hint"
          />
        </template>
      </template>
    </div>
  </div>
</template>
