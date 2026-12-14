<script setup lang="ts" generic="Value extends string">
defineProps<{
  options: { value: Value, label: string }[]
}>()

const picked = defineModel<Value>({ required: true })
</script>

<template>
  <div class="tabs">
    <button
      v-for="option in options"
      :key="option.value"
      class="tab"
      type="button"
      :aria-pressed="option.value === picked"
      @click="picked = option.value"
    >{{ option.label }}</button>
  </div>
</template>
