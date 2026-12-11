<script setup lang="ts">
import { computed } from 'vue'
import CategoryFilterSelect from './CategoryFilterSelect.vue'
import { t } from '@/i18n'
import type { CategoryFilter } from '@/types/category'
import type { FinanceFilter } from '@/types/cost'
import { monthName } from '@/utils/date'

/** Year, month and category filters of the costs or the income on the Finances page. */
const props = defineProps<{
  years: readonly number[]
  /** The categories in use (key and label). */
  categories: readonly { key: string; label: string }[]
}>()

const filter = defineModel<FinanceFilter>({ required: true })

/** v-select can't hold null as a value, so "all" is ' all'. */
const ALL = ' all'
const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const

const yearOptions = computed(() => [
  { title: t('finances.filters.allYears'), value: ALL },
  ...props.years.map((year) => ({ title: String(year), value: year })),
])
const monthOptions = computed(() => [
  { title: t('finances.filters.allMonths'), value: ALL },
  ...MONTHS.map((month) => ({ title: monthName(month), value: month })),
])

/** "All years" also shows every month (a month only applies within a year). */
const year = computed<number | typeof ALL>({
  get: () => filter.value.year ?? ALL,
  set: (value) =>
    (filter.value = value === ALL ? { ...filter.value, year: null, month: null } : { ...filter.value, year: value }),
})
const month = computed<number | typeof ALL>({
  get: () => filter.value.month ?? ALL,
  set: (value) => (filter.value = { ...filter.value, month: value === ALL ? null : value }),
})
const category = computed<CategoryFilter>({
  get: () => filter.value.category,
  set: (value) => (filter.value = { ...filter.value, category: value }),
})
</script>

<template>
  <div class="finance-filters">
    <v-select v-model="year" :label="t('finances.filters.year')" :items="yearOptions" hide-details />
    <v-select
      v-model="month"
      :label="t('finances.filters.month')"
      :items="monthOptions"
      :disabled="filter.year === null"
      hide-details
    />
    <CategoryFilterSelect v-model="category" :categories="categories" />
  </div>
</template>

<style scoped>
.finance-filters {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
}
</style>
