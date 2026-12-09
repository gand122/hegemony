import { z } from 'zod'
import { amount, countryId } from '../data/countries'
import { seedSchema, speedSchema } from './model'

export const commandSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('start'), player: countryId, seed: seedSchema }),
  z.strictObject({ type: z.literal('stepDay'), expectedDay: amount }),
  z.strictObject({ type: z.literal('tick'), expectedDay: amount }),
  z.strictObject({ type: z.literal('advance'), expectedTurn: amount }),
  z.strictObject({ type: z.literal('setPaused'), paused: z.boolean() }),
  z.strictObject({ type: z.literal('setSpeed'), speed: speedSchema }),
  z.strictObject({ type: z.literal('restore'), save: z.unknown() }),
])
export type GameCommand = z.infer<typeof commandSchema>
export type Command = GameCommand
