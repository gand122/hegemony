import { z } from 'zod'
import { amount, countryId, previousCountryIds, indexScore, regimeSchema } from '../data/countries'
import { gameDateSchema, monthIndex } from './calendar'
import { eventSchema, pendingEvents } from './events'
import { rngSchema } from './random'
import { economicSchema, historySchema, routeSchema } from './economy/model'
import { economicIntegrity } from './economy/validation'

import { governmentSchema } from './government/model'
import { domesticSchema } from './politics/model'
import { politicalIntegrity } from './politics/validation'
import { scienceSchema, nation } from './science/model'
import { scienceIntegrity } from './science/rules'
export const RULESET = 'politics-1' as const
export const HISTORY_LIMIT = 24
export const seedSchema = z.string().trim().min(1).max(96)
export const speedSchema = z.union([z.literal(1), z.literal(2), z.literal(4)])
const reportFields = {
  turn: z.int().positive(),
  opening: amount,
  income: amount,
  spent: amount,
  closing: amount,
}
export const legacyReportSchema = z
  .strictObject(reportFields)
  .refine(
    (r) =>
      Number.isSafeInteger(r.opening + r.income) && r.closing === r.opening + r.income - r.spent
  )
export const reportSchema = z
  .strictObject({ ...reportFields, borrowed: amount.optional(), repaid: amount.optional() })
  .refine(
    (r) =>
      Number.isSafeInteger(r.opening + r.income + (r.borrowed ?? 0)) &&
      r.closing === r.opening + r.income + (r.borrowed ?? 0) - r.spent - (r.repaid ?? 0)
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
const dailyCountry = z.strictObject({
  id: countryId,
  politics: z.strictObject({ regime: regimeSchema, stability: indexScore }),
  economy: z.strictObject({ gdp: amount, treasury: amount }),
  population: amount,
  resources: z.strictObject({ energyReserve: indexScore }),
  technologyPotential: indexScore,
  militaryPotential: indexScore,
})
export const countryStateSchema = dailyCountry.extend({ economy: economicSchema })
export type CountryState = z.infer<typeof countryStateSchema>
const dailyFields = {
  seed: seedSchema,
  player: countryId,
  date: gameDateSchema,
  paused: z.boolean(),
  speed: speedSchema,
  rng: rngSchema,
  events: z.array(eventSchema).length(3),
}
const previousId = z.enum(previousCountryIds)
const oldWorld = z.strictObject({
  ...dailyFields,
  ruleset: z.literal('daily-1'),
  player: previousId,
  countries: z.record(previousId, dailyCountry),
  reports: z.array(legacyReportSchema).max(HISTORY_LIMIT),
})
function consistent(s: z.infer<typeof oldWorld> | WorldState) {
  const player = Object.values(s.countries).find((c) => c.id === s.player)
  if (!player) return false
  return (
    Object.entries(s.countries).every(([id, c]) => c.id === id) &&
    ledgerMatches(s.reports, monthIndex(s.date), player.economy.treasury) &&
    pendingEvents(s.date).every(
      (e, i) => s.events[i]?.type === e.type && s.events[i]?.dueDay === e.dueDay
    )
  )
}
export const dailyWorldSchema = oldWorld.refine(consistent)
export const v4State = z.strictObject({
  ...dailyFields,
  ruleset: z.literal('economy-1'),
  player: previousId,
  countries: z.record(previousId, countryStateSchema),
  reports: z.array(reportSchema).max(HISTORY_LIMIT),
  economicStartTurn: amount,
  decisionSerial: amount,
  routes: z.array(routeSchema).max(128),
  history: z.array(historySchema).max(120),
})
export const v5State = v4State.extend({
  ruleset: z.literal('ministry-1'),
  government: governmentSchema,
})
export const v6State = v5State.extend({
  ruleset: z.literal('science-1'),
  science: z.record(previousId, nation),
})
const current = v5State.extend({
  player: countryId,
  countries: z.record(countryId, countryStateSchema),
  ruleset: z.literal(RULESET),
  science: scienceSchema,
  politicalStartTurn: amount,
  domestic: domesticSchema,
})
export type WorldState = z.infer<typeof current>
export type World = WorldState
export const worldSchema = current
  .refine(consistent)
  .refine(economicIntegrity)
  .refine(scienceIntegrity)
  .refine(politicalIntegrity)
