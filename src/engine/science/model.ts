import { z } from 'zod'
import { amount, countryId, countryIds, countries, indexScore } from '../../data/countries'
import { byKey } from '../../data/resources'
import { technologyIds, startingPrototype, initialControls } from '../../data/technologies'
export const techSchema = z.enum(technologyIds)
export const fundingSchema = z.int().min(0).max(15)
export const educationSchema = z.int().min(0).max(80)
export const stageSchema = z.int().min(0).max(4)
const agreement = z.strictObject({ tech: techSchema, partner: countryId })
const milestone = z.strictObject({ turn: amount, tech: techSchema, stage: stageSchema })
export const nation = z.strictObject({
  funding: fundingSchema,
  training: educationSchema,
  education: indexScore,
  labs: z.int().min(1).max(10),
  trainingProgress: amount.max(99),
  migration: z.int().min(-5).max(5),
  queue: z.array(techSchema).max(6),
  progress: z.record(
    techSchema,
    z.strictObject({ stage: stageSchema, paid: amount, licensor: countryId.nullable() })
  ),
  joint: agreement.extend({ months: amount.max(5) }).nullable(),
  purchase: agreement.nullable(),
  controls: z.array(countryId).max(21),
  last: z.strictObject({
    research: amount,
    training: amount,
    equipment: amount,
    tech: techSchema.nullable(),
    license: amount,
  }),
  history: z.array(milestone).max(24),
})
export const scienceSchema = z.record(countryId, nation)
export type ScienceState = z.infer<typeof nation>
export function newScience() {
  return byKey(countryIds, (id): ScienceState => {
    const base = countries[id].technologyPotential
    return {
      funding: 5,
      training: 0,
      education: base,
      labs: Math.floor(base / 17) + 1,
      trainingProgress: 0,
      migration: 0,
      queue: [],
      progress: byKey(technologyIds, (tech) => ({
        stage: startingPrototype[id] === tech ? 2 : 0,
        paid: 0,
        licensor: null,
      })),
      joint: null,
      purchase: null,
      controls: [...(initialControls[id] ?? [])],
      last: { research: 0, training: 0, equipment: 0, tech: null, license: 0 },
      history: [],
    }
  })
}
export const scienceAction = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('policy'), funding: fundingSchema, training: educationSchema }),
  z.strictObject({ kind: z.enum(['enqueue', 'remove', 'prioritize']), tech: techSchema }),
  z.strictObject({ kind: z.enum(['license', 'joint']), tech: techSchema, partner: countryId }),
  z.strictObject({ kind: z.enum(['cancelLicense', 'endJoint']) }),
  z.strictObject({ kind: z.literal('control'), partner: countryId, restricted: z.boolean() }),
])
export type ScienceAction = z.infer<typeof scienceAction>
