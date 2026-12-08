import { describe, expect, it, vi } from 'vitest'

vi.mock('@/repositories/recurring-cost.repository', () => ({
  findAll: vi.fn(),
  insert: vi.fn(),
  insertWithFirstPayment: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  recordPayments: vi.fn(),
}))

import * as repository from '@/repositories/recurring-cost.repository'
import { MissingReferenceError } from '@/repositories/repository-errors'
import * as service from '@/services/recurring-cost.service'
import { CostValues, type CostInput } from '@/types/cost'
import { RecurringCostValues, type RecurringCost, type RecurringCostInput } from '@/types/recurring-cost'

const input: RecurringCostInput = {
  description: 'Gardener',
  amountCents: 80_00,
  category: 'Haushaltsnahe Dienstleistungen',
  intervalValue: 1,
  intervalUnit: 'month',
  startDate: '2026-01-15',
  autopay: false,
}
const rule: RecurringCost = {
  ...input,
  id: 4,
  payee: null,
  category: 'Haushaltsnahe Dienstleistungen',
  paymentMethod: null,
  householdObjectId: null,
  endDate: null,
  nextDueDate: '2026-01-15',
  notes: null,
  createdAt: '',
  updatedAt: '',
}
const costInput: CostInput = {
  paidDate: '2026-01-16',
  amountCents: 85_00,
  description: 'Gardener',
}
const missing = new MissingReferenceError('FOREIGN KEY constraint failed')
const gone = 'The selected object or investment no longer exists.'

describe('rules', () => {
  it('lists, creates and updates rules from validated values', async () => {
    vi.mocked(repository.findAll).mockResolvedValue([])
    await expect(service.listRecurringCosts()).resolves.toEqual([])
    vi.mocked(repository.insert).mockResolvedValue(4)
    await expect(service.createRecurringCost(input)).resolves.toBe(4)
    expect(vi.mocked(repository.insert).mock.calls[0]?.[0]).toBeInstanceOf(RecurringCostValues)
    vi.mocked(repository.update).mockResolvedValue(true)
    await service.updateRecurringCost(4, input)
  })

  it('creates a rule with its first payment, unless that is still to come', async () => {
    vi.mocked(repository.insertWithFirstPayment).mockResolvedValue(9)
    await expect(service.createRecurringCostWithPayment(input, '2026-01-15')).resolves.toBe(9)
    const [values, nextDueDate, cost] = vi.mocked(repository.insertWithFirstPayment).mock.calls[0] ?? []
    expect(values).toBeInstanceOf(RecurringCostValues)
    expect(nextDueDate).toBe('2026-02-15')
    expect(cost).toBeInstanceOf(CostValues)
    expect(cost).toMatchObject({ paidDate: '2026-01-15', amountCents: 80_00, description: 'Gardener' })
    vi.mocked(repository.insert).mockResolvedValue(4)
    await expect(service.createRecurringCostWithPayment(input, '2026-01-14')).resolves.toBeNull()
    expect(repository.insert).toHaveBeenCalledTimes(1)
  })

  it('reports deleted references when creating a rule with its first payment', async () => {
    vi.mocked(repository.insertWithFirstPayment).mockRejectedValue(missing)
    await expect(service.createRecurringCostWithPayment(input, '2026-02-01')).rejects.toThrow(gone)
    vi.mocked(repository.insert).mockRejectedValue(missing)
    await expect(service.createRecurringCostWithPayment(input, '2026-01-01')).rejects.toThrow(gone)
  })

  it('reports deleted rules and references', async () => {
    vi.mocked(repository.update).mockResolvedValue(false)
    await expect(service.updateRecurringCost(4, input)).rejects.toThrow('This recurring cost no longer exists.')
    vi.mocked(repository.insert).mockRejectedValue(missing)
    await expect(service.createRecurringCost(input)).rejects.toThrow(gone)
    vi.mocked(repository.update).mockRejectedValue(missing)
    await expect(service.updateRecurringCost(4, input)).rejects.toThrow(gone)
    vi.mocked(repository.remove).mockResolvedValue(true)
    await service.deleteRecurringCost(4)
    vi.mocked(repository.remove).mockResolvedValue(false)
    await expect(service.deleteRecurringCost(4)).rejects.toThrow('This recurring cost no longer exists.')
  })
})

describe('payments', () => {
  it('records a confirmed payment with its (corrected) cost and moves the rule on', async () => {
    vi.mocked(repository.recordPayments).mockResolvedValue(1)
    await service.confirmPayment({ rule, dueDate: '2026-01-15', moreCount: 0 }, costInput)
    const [payment] = vi.mocked(repository.recordPayments).mock.calls[0]?.[0] ?? []
    expect(payment).toMatchObject({ ruleId: 4, dueDate: '2026-01-15', nextDueDate: '2026-02-15' })
    expect(payment?.costs[0]).toBeInstanceOf(CostValues)
    expect(payment?.costs[0]?.amountCents).toBe(85_00)
  })

  it('reports a payment recorded meanwhile, or a deleted reference', async () => {
    vi.mocked(repository.recordPayments).mockResolvedValue(0)
    const due = { rule, dueDate: '2026-01-15', moreCount: 0 }
    await expect(service.confirmPayment(due, costInput)).rejects.toThrow('This payment was already recorded.')
    vi.mocked(repository.recordPayments).mockRejectedValue(missing)
    await expect(service.confirmPayment(due, costInput)).rejects.toThrow(gone)
  })

  it('skips a payment, checking the next due date as loaded', async () => {
    vi.mocked(repository.recordPayments).mockResolvedValue(0)
    await service.skipPayment({ rule: { ...rule, nextDueDate: '2026-01-10' }, dueDate: '2026-01-15', moreCount: 1 })
    expect(vi.mocked(repository.recordPayments).mock.calls[0]?.[0]).toEqual([
      { ruleId: 4, dueDate: '2026-01-10', nextDueDate: '2026-02-15', costs: [] },
    ])
  })

  it('creates the due autopay rows, or nothing when none is due', async () => {
    const autopay = { ...rule, autopay: true }
    await expect(service.createDueAutopayCosts([autopay], '2026-01-01')).resolves.toBe(0)
    expect(repository.recordPayments).not.toHaveBeenCalled()

    vi.mocked(repository.recordPayments).mockResolvedValue(2)
    await expect(service.createDueAutopayCosts([autopay, rule], '2026-02-20')).resolves.toBe(2)
    const [run] = vi.mocked(repository.recordPayments).mock.calls[0]?.[0] ?? []
    expect(run).toMatchObject({ ruleId: 4, dueDate: '2026-01-15', nextDueDate: '2026-03-15' })
    expect(run?.costs.map((cost) => [cost.paidDate, cost.category])).toEqual([
      ['2026-01-15', 'Haushaltsnahe Dienstleistungen'],
      ['2026-02-15', 'Haushaltsnahe Dienstleistungen'],
    ])
  })
})
