import { z } from 'zod'
import { amount, countryId } from '../data/countries'
import { seedSchema } from './model'

export const commandSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('start'), player: countryId, seed: seedSchema }),
  z.strictObject({ type: z.literal('advance'), expectedTurn: amount }),
  z.strictObject({ type: z.literal('restore'), save: z.unknown() }),
])
export type Command = z.infer<typeof commandSchema>
