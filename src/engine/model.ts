import { z } from 'zod'
import { amount, countryId, countryIds, indexScore, regimeSchema } from '../data/countries'
import { gameDateSchema, monthIndex } from './calendar'
import { eventSchema, pendingEvents } from './events'
import { rngSchema } from './random'

export const RULESET = 'daily-1' as const
export const HISTORY_LIMIT = 24
export const seedSchema = z.string().trim().min(1).max(96)
export const speedSchema = z.union([z.literal(1), z.literal(2), z.literal(4)])
export const reportSchema = z
  .strictObject({
    turn: z.int().positive(),
    opening: amount,
    income: amount,
    spent: amount,
    closing: amount,
  })
  .refine(
    (r) =>
      Number.isSafeInteger(r.opening + r.income) && r.closing === r.opening + r.income - r.spent,
    { message: 'UNBALANCED_REPORT' }
  )
export type Report = z.infer<typeof reportSchema>

export function ledgerMatches(reports: Report[], turn: number, treasury: number) {
  if (reports.length !== Math.min(turn, HISTORY_LIMIT)) return false
  return (
    reports.every(
      (r, i) =>
        r.turn === turn - reports.length + i + 1 &&
        (i === 0 || reports[i - 1]?.closing === r.opening)
    ) &&
    (reports.length === 0 || reports.at(-1)?.closing === treasury)
  )
}

export const countryStateSchema = z.strictObject({
  id: countryId,
  politics: z.strictObject({ regime: regimeSchema, stability: indexScore }),
  economy: z.strictObject({ gdp: amount, treasury: amount }),
  population: amount,
  resources: z.strictObject({ energyReserve: indexScore }),
  technologyPotential: indexScore,
  militaryPotential: indexScore,
})
export type CountryState = z.infer<typeof countryStateSchema>

export const worldSchema = z
  .strictObject({
    ruleset: z.literal(RULESET),
    seed: seedSchema,
    player: countryId,
    date: gameDateSchema,
    paused: z.boolean(),
    speed: speedSchema,
    rng: rngSchema,
    countries: z.record(countryId, countryStateSchema),
    events: z.array(eventSchema).length(3),
    reports: z.array(reportSchema).max(HISTORY_LIMIT),
  })
  .superRefine((s, ctx) => {
    if (countryIds.some((id) => s.countries[id].id !== id))
      ctx.addIssue({ code: 'custom', message: 'INVALID_COUNTRY_ID' })
    if (!ledgerMatches(s.reports, monthIndex(s.date), s.countries[s.player].economy.treasury))
      ctx.addIssue({ code: 'custom', message: 'INVALID_LEDGER' })
    const expected = pendingEvents(s.date)
    if (expected.some((e, i) => s.events[i]?.type !== e.type || s.events[i]?.dueDay !== e.dueDay))
      ctx.addIssue({ code: 'custom', message: 'INVALID_QUEUE' })
  })
export type WorldState = z.infer<typeof worldSchema>
export type World = WorldState
