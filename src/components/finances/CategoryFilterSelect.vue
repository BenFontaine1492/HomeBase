<script setup lang="ts">
import { computed } from 'vue'
import { t } from '@/i18n'
import { NO_CATEGORY, noCategoryLabel, type CategoryFilter } from '@/types/category'

/** Picks the category to show: all, one of `categories`, or the entries without a category. */
const props = defineProps<{
  /** The categories in use (key and label). */
  categories: readonly { key: string; label: string }[]
}>()

const filter = defineModel<CategoryFilter>({ required: true })

/** v-select can't hold null as a value, so "all" is ' all' (no category key, as keys are trimmed text). */
const ALL = ' all'

const options = computed(() => [
  { title: t('finances.filters.allCategories'), value: ALL },
  ...props.categories.map((category) => ({ title: category.label, value: category.key })),
  { title: noCategoryLabel(), value: NO_CATEGORY },
])

const category = computed<string>({
  get: () => filter.value ?? ALL,
  set: (value) => (filter.value = value === ALL ? null : value),
})
</script>

<template>
  <v-select v-model="category" :label="t('finances.category')" :items="options" hide-details />
</template>
