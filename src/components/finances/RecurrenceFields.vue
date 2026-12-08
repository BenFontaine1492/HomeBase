<script setup lang="ts">
import { computed } from 'vue'
import DateField from '@/components/common/DateField.vue'
import { t } from '@/i18n'
import { INTERVAL_UNITS, MAX_INTERVAL_VALUE, type IntervalUnit } from '@/types/maintenance-task'
import { parseIntervalValue } from '@/types/recurring-schedule'

/**
 * How a recurring cost or income comes back: every n days/weeks/months/years, until
 * an optional last payment, maybe automatically. The first payment is the form's date.
 */
defineProps<{
  /** e.g. "Paid automatically (e.g. by direct debit)". */
  autopayLabel: string
}>()

const intervalValue = defineModel<string>('intervalValue', { required: true })
const intervalUnit = defineModel<IntervalUnit>('intervalUnit', { required: true })
const endDate = defineModel<string>('endDate', { required: true })
const autopay = defineModel<boolean>('autopay', { required: true })

const unitOptions = computed(() =>
  INTERVAL_UNITS.map((unit) => ({ title: t(`costs.recurring.units.${unit}`), value: unit })),
)

const intervalRule = (value: string): true | string =>
  parseIntervalValue(value) !== null || t('common.wholeNumberRange', { max: MAX_INTERVAL_VALUE })
</script>

<template>
  <div class="d-flex ga-4">
    <v-text-field
      v-model="intervalValue"
      :label="t('costs.recurring.form.every')"
      v-bind="{ inputmode: 'numeric' }"
      :rules="[intervalRule]"
      class="flex-1-1"
    />
    <v-select v-model="intervalUnit" :label="t('costs.recurring.form.unit')" :items="unitOptions" class="flex-1-1" />
    <DateField
      v-model="endDate"
      :label="t('costs.recurring.form.endDate')"
      :hint="t('costs.recurring.form.endDateHint')"
      class="flex-1-1"
    />
  </div>
  <v-checkbox
    :model-value="autopay"
    :label="autopayLabel"
    hide-details
    @update:model-value="(checked: boolean | null) => (autopay = checked === true)"
  />
</template>
