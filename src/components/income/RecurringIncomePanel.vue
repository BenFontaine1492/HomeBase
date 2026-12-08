<script setup lang="ts">
import { computed, ref } from 'vue'
import ConfirmDialog from '@/components/common/ConfirmDialog.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ListSection from '@/components/common/ListSection.vue'
import CategoryFilterSelect from '@/components/finances/CategoryFilterSelect.vue'
import RecurringIncomeFormDialog from './RecurringIncomeFormDialog.vue'
import RecurringIncomeListItem from './RecurringIncomeListItem.vue'
import { useRecurringIncome } from '@/composables/useRecurringIncome'
import { t } from '@/i18n'
import { categoriesOf, matchesCategory, type CategoryFilter } from '@/types/category'
import type { RecurringIncome } from '@/types/recurring-income'

/** The recurring income on the "Recurring" tab of the Finances page: the rules, with create/edit/delete. */
const { rules, isLoading, deleteRule } = useRecurringIncome()

const categoryFilter = ref<CategoryFilter>(null)
const categories = computed(() => categoriesOf(rules.value))
const shown = computed(() => rules.value.filter((rule) => matchesCategory(rule, categoryFilter.value)))

const isFormOpen = ref(false)
const ruleToEdit = ref<RecurringIncome | null>(null)
const isDeleteOpen = ref(false)
const ruleToDelete = ref<RecurringIncome | null>(null)

function openForm(rule: RecurringIncome | null): void {
  ruleToEdit.value = rule
  isFormOpen.value = true
}

function openDelete(rule: RecurringIncome): void {
  ruleToDelete.value = rule
  isDeleteOpen.value = true
}

async function deleteSelected(): Promise<void> {
  if (ruleToDelete.value) await deleteRule(ruleToDelete.value.id)
}
</script>

<template>
  <ListSection :title="t('income.recurring.title')" :count="shown.length" :subtitle="t('income.recurring.subtitle')">
    <template #actions>
      <CategoryFilterSelect
        v-if="rules.length > 0"
        v-model="categoryFilter"
        :categories="categories"
        class="recurring-filter"
      />
      <v-btn prepend-icon="mdi-plus" :text="t('income.recurring.add')" v-bind="{ onClick: () => openForm(null) }" />
    </template>
    <RecurringIncomeListItem v-for="rule in shown" :key="rule.id" :rule="rule" @edit="openForm" @delete="openDelete" />
    <v-card v-if="shown.length === 0 && !isLoading">
      <EmptyState
        icon="mdi-autorenew"
        :title="rules.length === 0 ? t('income.recurring.emptyTitle') : t('income.recurring.noMatchTitle')"
        :text="rules.length === 0 ? t('income.recurring.emptyText') : t('income.recurring.noMatchText')"
      />
    </v-card>
  </ListSection>

  <RecurringIncomeFormDialog v-model="isFormOpen" :rule="ruleToEdit" />
  <ConfirmDialog v-model="isDeleteOpen" :title="t('income.recurring.delete.title')" :action="deleteSelected">
    <template v-if="ruleToDelete">
      {{ t('income.recurring.delete.text', { name: ruleToDelete.description }) }}
    </template>
  </ConfirmDialog>
</template>

<style scoped>
.recurring-filter {
  width: 240px;
}
</style>
