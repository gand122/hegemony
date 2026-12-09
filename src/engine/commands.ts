import { z } from 'zod'
import { amount, countryId } from '../data/countries'
import {
  goodSchema,
  ownershipSchema,
  policySchema,
  targetSchema,
  workSchema,
} from './economy/model'
import { seedSchema, speedSchema } from './model'

export const commandSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('start'), player: countryId, seed: seedSchema }),
  z.strictObject({ type: z.literal('stepDay'), expectedDay: amount }),
  z.strictObject({ type: z.literal('tick'), expectedDay: amount }),
  z.strictObject({ type: z.literal('advance'), expectedTurn: amount }),
  z.strictObject({ type: z.literal('setPaused'), paused: z.boolean() }),
  z.strictObject({ type: z.literal('setSpeed'), speed: speedSchema }),
  z.strictObject({ type: z.literal('setPolicy'), serial: amount, policy: policySchema }),
  z.strictObject({
    type: z.literal('orderWorks'),
    serial: amount,
    target: targetSchema,
    owner: ownershipSchema,
    kind: workSchema,
  }),
  z.strictObject({ type: z.literal('cancelWorks'), serial: amount, project: amount }),
  z.strictObject({
    type: z.literal('signTrade'),
    serial: amount,
    partner: countryId,
    direction: z.enum(['import', 'export']),
    good: goodSchema,
    quantity: z.int().min(1).max(200),
  }),
  z.strictObject({
    type: z.literal('endTrade'),
    serial: amount,
    partner: countryId,
    good: goodSchema,
  }),
  z.strictObject({ type: z.literal('restore'), save: z.unknown() }),
])
export type GameCommand = z.infer<typeof commandSchema>
export type Command = GameCommand
