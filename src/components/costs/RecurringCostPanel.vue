<script setup lang="ts">
import { computed, ref } from 'vue'
import ConfirmDialog from '@/components/common/ConfirmDialog.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ListSection from '@/components/common/ListSection.vue'
import CategoryFilterSelect from '@/components/finances/CategoryFilterSelect.vue'
import RecurringCostFormDialog from './RecurringCostFormDialog.vue'
import RecurringCostListItem from './RecurringCostListItem.vue'
import { useRecurringCosts } from '@/composables/useRecurringCosts'
import { t } from '@/i18n'
import { categoriesOf, matchesCategory, type CategoryFilter } from '@/types/category'
import type { RecurringCost } from '@/types/recurring-cost'

/** The recurring costs on the "Recurring" tab of the Finances page: the rules, with create/edit/delete. */
const { rules, isLoading, deleteRule } = useRecurringCosts()

const categoryFilter = ref<CategoryFilter>(null)
const categories = computed(() => categoriesOf(rules.value))
const shown = computed(() => rules.value.filter((rule) => matchesCategory(rule, categoryFilter.value)))

const isFormOpen = ref(false)
const ruleToEdit = ref<RecurringCost | null>(null)
const isDeleteOpen = ref(false)
const ruleToDelete = ref<RecurringCost | null>(null)

function openForm(rule: RecurringCost | null): void {
  ruleToEdit.value = rule
  isFormOpen.value = true
}

function openDelete(rule: RecurringCost): void {
  ruleToDelete.value = rule
  isDeleteOpen.value = true
}

async function deleteSelected(): Promise<void> {
  if (ruleToDelete.value) await deleteRule(ruleToDelete.value.id)
}
</script>

<template>
  <ListSection :title="t('costs.recurring.title')" :count="shown.length" :subtitle="t('costs.recurring.subtitle')">
    <template #actions>
      <CategoryFilterSelect
        v-if="rules.length > 0"
        v-model="categoryFilter"
        :categories="categories"
        class="recurring-filter"
      />
      <v-btn prepend-icon="mdi-plus" :text="t('costs.recurring.add')" v-bind="{ onClick: () => openForm(null) }" />
    </template>
    <RecurringCostListItem v-for="rule in shown" :key="rule.id" :rule="rule" @edit="openForm" @delete="openDelete" />
    <v-card v-if="shown.length === 0 && !isLoading">
      <EmptyState
        icon="mdi-autorenew"
        :title="rules.length === 0 ? t('costs.recurring.emptyTitle') : t('costs.recurring.noMatchTitle')"
        :text="rules.length === 0 ? t('costs.recurring.emptyText') : t('costs.recurring.noMatchText')"
      />
    </v-card>
  </ListSection>

  <RecurringCostFormDialog v-model="isFormOpen" :rule="ruleToEdit" />
  <ConfirmDialog v-model="isDeleteOpen" :title="t('costs.recurring.delete.title')" :action="deleteSelected">
    <template v-if="ruleToDelete">
      {{ t('costs.recurring.delete.text', { name: ruleToDelete.description }) }}
    </template>
  </ConfirmDialog>
</template>

<style scoped>
.recurring-filter {
  width: 240px;
}
</style>
