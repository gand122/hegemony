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

import {
  strategySchema,
  levelSchema,
  modeSchema,
  taskSchema,
  limitSchema,
} from './government/model'
import { politicalAction, systemSchema } from './politics/model'
import { scienceAction } from './science/model'
export const commandSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('science'), serial: amount, action: scienceAction }),
  z.strictObject({ type: z.literal('politics'), serial: amount, action: politicalAction }),
  z.strictObject({
    type: z.literal('start'),
    player: countryId,
    seed: seedSchema,
    system: systemSchema.optional(),
  }),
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
  z.strictObject({ type: z.literal('strategy'), serial: amount, strategy: strategySchema }),
  z.strictObject({ type: z.literal('management'), serial: amount, level: levelSchema }),
  z.strictObject({
    type: z.literal('delegate'),
    serial: amount,
    mode: modeSchema,
    limit: limitSchema,
  }),
  z.strictObject({
    type: z.literal('resolve'),
    serial: amount,
    task: taskSchema,
    approve: z.boolean(),
    turn: amount,
  }),
  z.strictObject({
    type: z.literal('lesson'),
    serial: amount,
    action: z.enum(['begin', 'skip', 'indicators', 'observe', 'review', 'save']),
  }),
  z.strictObject({ type: z.literal('restore'), save: z.unknown() }),
])
export type GameCommand = z.infer<typeof commandSchema>
export type Command = GameCommand
