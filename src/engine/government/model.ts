import { z } from 'zod'
import { amount, countryId } from '../../data/countries'
import { strategyIds } from '../../data/strategies'
import { goodSchema, targetSchema } from '../economy/model'

export const strategySchema = z.enum(strategyIds)
export const levelSchema = z.enum(['casual', 'standard', 'expert'])
export const modeSchema = z.enum(['manual', 'partial', 'full'])
export const defaultsByLevel = { casual: 'full', standard: 'partial', expert: 'manual' } as const
export const limitSchema = amount.max(100000)
export const mandateSchema = z.strictObject({ mode: modeSchema, limit: limitSchema })
export type Mandate = z.infer<typeof mandateSchema>
export const taskSchema = z.enum(['supply', 'invest', 'tax'])
export type Task = z.infer<typeof taskSchema>
export const tutorialSchema = z.enum([
  'offer',
  'indicators',
  'time',
  'strategy',
  'budget',
  'delegate',
  'observe',
  'review',
  'save',
  'done',
  'skipped',
])
const entry = z.discriminatedUnion('type', [
  z.strictObject({
    turn: amount,
    type: z.literal('supply'),
    good: goodSchema,
    seller: countryId,
    quantity: amount,
    cost: amount,
    reason: z.enum(['construction', 'priority', 'reserve']),
    limit: limitSchema,
  }),
  z.strictObject({ turn: amount, type: z.literal('unavailable'), good: goodSchema }),
  z.strictObject({
    turn: amount,
    type: z.literal('invest'),
    target: targetSchema,
    strategy: strategySchema,
    approved: z.boolean(),
  }),
  z.strictObject({ turn: amount, type: z.literal('tax'), rate: amount.max(50) }),
  z.strictObject({ turn: amount, type: z.literal('cancel'), task: taskSchema }),
])
export type Entry = z.infer<typeof entry>
export const governmentSchema = z.strictObject({
  level: levelSchema,
  economy: mandateSchema.extend({
    strategy: strategySchema,
    ratified: z.boolean(),
    skip: z.array(taskSchema).max(3),
    nextInvestment: amount,
    log: z.array(entry).max(48),
  }),
  tutorial: z.strictObject({
    step: tutorialSchema,
    start: amount,
    reviewAt: amount,
    before: z
      .strictObject({ gdp: amount, treasury: amount, unemployment: amount.max(10000) })
      .nullable(),
  }),
})
export type Government = z.infer<typeof governmentSchema>
export function newGovernment(): Government {
  return {
    level: 'standard',
    economy: {
      mode: 'partial',
      limit: 500,
      strategy: 'balanced',
      ratified: false,
      skip: [],
      nextInvestment: 0,
      log: [],
    },
    tutorial: { step: 'offer', start: 0, reviewAt: 0, before: null },
  }
}
