<script setup lang="ts">
import { computed, reactive, useId, watch } from 'vue'
import AppDialog from '@/components/common/AppDialog.vue'
import DateField from '@/components/common/DateField.vue'
import CategoryField from '@/components/finances/CategoryField.vue'
import RecurrenceFields from '@/components/finances/RecurrenceFields.vue'
import { useAsyncAction } from '@/composables/useAsyncAction'
import { useCosts } from '@/composables/useCosts'
import { useHouseholdObjects } from '@/composables/useHouseholdObjects'
import { useRecurringCosts } from '@/composables/useRecurringCosts'
import { t } from '@/i18n'
import { categorySuggestions } from '@/types/category'
import {
  defaultCostCategories,
  inputOfCost,
  PAYMENT_METHODS,
  paymentMethodLabel,
  type Cost,
  type CostInput,
  type PaymentMethod,
} from '@/types/cost'
import type { IntervalUnit } from '@/types/maintenance-task'
import type { DuePayment, RecurringCostInput } from '@/types/recurring-cost'
import { parseIntervalValue } from '@/types/recurring-schedule'
import { centsToAmountInput, currencyCode, parseAmountToCents } from '@/utils/currency'
import { todayIsoDate } from '@/utils/date'

/**
 * Adds a cost (`prefill` fills in the form, e.g. from an investment), or edits `cost`.
 * With `payment` it records that due payment of a recurring cost ("Paid…"; the
 * prefill is the rule's values). A new cost can be marked as recurring: then saving
 * creates the rule and records its first payment. Emits `created` with the id of the
 * new cost, so receipts can be attached next.
 */
const props = defineProps<{
  cost?: Cost | null
  prefill?: Partial<CostInput> | null
  payment?: DuePayment | null
}>()

const emit = defineEmits<{
  created: [id: number]
}>()

const open = defineModel<boolean>({ required: true })

const { costs, addCost, updateCost } = useCosts()
const { rules: costRules, confirmPayment, addRuleWithPayment } = useRecurringCosts()
const { objects, ensureLoaded: loadObjects } = useHouseholdObjects()
const { isRunning: isSaving, error: submitError, run } = useAsyncAction()
const formId = useId()

/** v-select can't hold null as a value: "none" is 0 (ids start at 1) or 'none'. */
const NONE = 0
const NO_METHOD = 'none'

interface FormState {
  description: string
  paidDate: string
  amount: string
  category: string
  payee: string
  paymentMethod: PaymentMethod | typeof NO_METHOD
  objectId: number
  notes: string
  /** Recurring: the date is the first payment, the rule comes back every interval. */
  isRecurring: boolean
  intervalValue: string
  intervalUnit: IntervalUnit
  endDate: string
  autopay: boolean
}

const form = reactive<FormState>(formFor(null, null))
/** Kept from the cost or the prefill; the form doesn't edit it. */
let investmentId: number | null = null

const isEditMode = computed<boolean>(() => props.cost != null)
/** Only a new cost of its own can be recurring (not a due payment or the purchase of an investment). */
const canRecur = computed<boolean>(() => props.cost == null && props.payment == null && props.prefill == null)
const isRecurring = computed<boolean>(() => canRecur.value && form.isRecurring)
const title = computed<string>(() => {
  if (isEditMode.value) return t('costs.form.editTitle')
  if (props.payment) return t('costs.due.formTitle')
  return isRecurring.value ? t('costs.recurring.form.addTitle') : t('costs.form.addTitle')
})
const subtitle = computed<string>(() => {
  if (props.payment) return t('costs.due.formSubtitle')
  return isRecurring.value ? t('costs.recurring.form.subtitle') : t('costs.form.subtitle')
})
const saveLabel = computed<string>(() => {
  if (isEditMode.value) return t('common.saveChanges')
  if (props.payment) return t('costs.due.record')
  return isRecurring.value ? t('costs.recurring.form.save') : t('costs.form.save')
})
/** The cost of a maintenance record: its record owns the date, the amount and the payee. */
const isRecordCost = computed<boolean>(() => props.cost != null && props.cost.maintenanceRecordId !== null)

/** The default categories, then those used before (like attribute names). */
const suggestions = computed<string[]>(() =>
  categorySuggestions(
    defaultCostCategories(),
    [...costs.value, ...costRules.value].map((entry) => entry.category),
  ),
)
const methodOptions = computed(() => [
  { title: t('costs.form.noPaymentMethod'), value: NO_METHOD },
  ...PAYMENT_METHODS.map((method) => ({ title: paymentMethodLabel(method), value: method })),
])
const objectOptions = computed(() => [
  { title: t('costs.form.noObject'), value: NONE },
  ...objects.value.map((object) => ({ title: object.name, value: object.id })),
])

const amountCents = computed<number | null>(() => parseAmountToCents(form.amount))
const intervalValue = computed<number | null>(() => parseIntervalValue(form.intervalValue))
/** A recurring cost also needs an amount above 0 and a valid interval. */
const isRecurrenceValid = computed<boolean>(
  () => !isRecurring.value || ((amountCents.value ?? 0) > 0 && intervalValue.value !== null),
)
const isValid = computed<boolean>(
  () =>
    (isRecordCost.value || form.description.trim() !== '') &&
    form.paidDate !== '' &&
    amountCents.value !== null &&
    isRecurrenceValid.value,
)

const rules = {
  amount: (value: string): true | string => {
    const cents = parseAmountToCents(value)
    return (cents !== null && (!isRecurring.value || cents > 0)) || t('common.invalidAmount')
  },
}

function amountText(cents: number | undefined): string {
  return cents === undefined ? '' : centsToAmountInput(cents)
}

/** The form for editing `cost`, or a new cost (filled in from `prefill`). */
function formFor(cost: Cost | null | undefined, prefill: Partial<CostInput> | null | undefined): FormState {
  return formOf(cost ? inputOfCost(cost) : (prefill ?? {}))
}

function formOf(source: Partial<CostInput>): FormState {
  return {
    description: source.description ?? '',
    paidDate: source.paidDate ?? todayIsoDate(),
    amount: amountText(source.amountCents),
    category: source.category ?? '',
    payee: source.payee ?? '',
    paymentMethod: source.paymentMethod ?? NO_METHOD,
    objectId: source.householdObjectId ?? NONE,
    notes: source.notes ?? '',
    isRecurring: false,
    intervalValue: '1',
    intervalUnit: 'month',
    endDate: '',
    autopay: false,
  }
}

watch(open, (isOpen) => {
  if (!isOpen) return
  void loadObjects()
  Object.assign(form, formFor(props.cost, props.prefill))
  investmentId = props.cost?.investmentId ?? props.prefill?.investmentId ?? null
  submitError.value = null
})

function inputOf(amount: number): CostInput {
  return {
    description: form.description,
    paidDate: form.paidDate,
    amountCents: amount,
    category: form.category,
    payee: form.payee,
    paymentMethod: form.paymentMethod === NO_METHOD ? null : form.paymentMethod,
    householdObjectId: form.objectId === NONE ? null : form.objectId,
    investmentId,
    notes: form.notes,
  }
}

/** The rule of a recurring cost: the form's date is its first payment. */
function ruleInputOf(input: CostInput, interval: number): RecurringCostInput {
  return {
    description: input.description,
    amountCents: input.amountCents,
    category: input.category,
    payee: input.payee,
    paymentMethod: input.paymentMethod,
    householdObjectId: input.householdObjectId,
    intervalValue: interval,
    intervalUnit: form.intervalUnit,
    startDate: input.paidDate,
    endDate: form.endDate,
    autopay: form.autopay,
    notes: input.notes,
  }
}

/** Creates the rule and records its first payment; opens the receipts of that payment, if any. */
async function addRecurring(input: CostInput, interval: number): Promise<void> {
  const costId = await addRuleWithPayment(ruleInputOf(input, interval))
  if (costId !== null) emit('created', costId)
}

function submit(): Promise<void> {
  if (!isValid.value || amountCents.value === null) return Promise.resolve()
  const input = inputOf(amountCents.value)
  const interval = isRecurring.value ? intervalValue.value : null
  const { cost, payment } = props
  return run(async () => {
    if (cost) await updateCost(cost.id, input)
    else if (payment) await confirmPayment(payment, input)
    else if (interval !== null) await addRecurring(input, interval)
    else emit('created', await addCost(input))
    open.value = false
  })
}
</script>

<template>
  <AppDialog v-model="open" :title="title" :subtitle="subtitle" :busy="isSaving" required-hint>
    <v-form v-bind="{ id: formId }" @submit.prevent="submit">
      <v-alert v-if="isRecordCost" type="info" density="compact" class="mb-4">
        {{ t('costs.form.recordCostHint') }}
      </v-alert>
      <v-text-field
        v-model="form.description"
        :label="isRecordCost ? t('costs.form.descriptionOptional') : t('costs.form.description')"
        :placeholder="t('costs.form.descriptionPlaceholder')"
        autofocus
      />
      <div class="d-flex ga-4">
        <DateField
          v-model="form.paidDate"
          :label="isRecurring ? t('costs.recurring.form.startDate') : t('costs.form.paidDate')"
          required
          :disabled="isRecordCost"
          class="flex-1-1"
        />
        <v-text-field
          v-model="form.amount"
          :label="t('costs.form.amount', { currency: currencyCode() })"
          v-bind="{ inputmode: 'decimal' }"
          :rules="[rules.amount]"
          :disabled="isRecordCost"
          class="flex-1-1"
        />
      </div>
      <template v-if="canRecur">
        <v-checkbox
          :model-value="form.isRecurring"
          :label="t('costs.form.recurring')"
          hide-details
          @update:model-value="(checked: boolean | null) => (form.isRecurring = checked === true)"
        />
        <template v-if="form.isRecurring">
          <p class="recurring-hint hb-caption text-medium-emphasis">{{ t('costs.form.recurringHint') }}</p>
          <RecurrenceFields
            v-model:intervalValue="form.intervalValue"
            v-model:intervalUnit="form.intervalUnit"
            v-model:endDate="form.endDate"
            v-model:autopay="form.autopay"
            :autopay-label="t('costs.recurring.form.autopay')"
          />
        </template>
      </template>
      <CategoryField v-model="form.category" :suggestions="suggestions" />
      <div class="d-flex ga-4">
        <v-text-field v-model="form.payee" :label="t('costs.form.payee')" :disabled="isRecordCost" class="flex-1-1" />
        <v-select
          v-model="form.paymentMethod"
          :label="t('costs.form.paymentMethod')"
          :items="methodOptions"
          class="flex-1-1"
        />
      </div>
      <v-autocomplete
        v-if="investmentId === null && !isRecordCost"
        v-model="form.objectId"
        :label="t('costs.form.object')"
        :items="objectOptions"
      />
      <v-textarea v-model="form.notes" :label="t('common.notes')" rows="2" auto-grow />
      <p v-if="!isEditMode" class="hb-caption text-medium-emphasis">{{ t('costs.form.receiptsHint') }}</p>
    </v-form>
    <v-alert v-if="submitError" type="error" density="compact" class="mt-4">{{ submitError }}</v-alert>

    <template #actions>
      <v-btn
        v-bind="{ type: 'submit', form: formId }"
        color="primary"
        variant="flat"
        :loading="isSaving"
        :disabled="!isValid"
      >
        {{ saveLabel }}
      </v-btn>
      <v-btn :disabled="isSaving" v-bind="{ onClick: () => (open = false) }">{{ t('common.cancel') }}</v-btn>
    </template>
  </AppDialog>
</template>

<style scoped>
.recurring-hint {
  margin-bottom: 16px;
}
</style>
