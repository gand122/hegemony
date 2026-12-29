import { z } from 'zod'
import { amount, countryId, indexScore } from '../../data/countries'
import {
  systems,
  parties,
  laws,
  portfolios,
  candidates,
  groups,
  budgets,
  programmes,
} from '../../data/politics'
export const systemSchema = z.enum(systems)
const party = z.enum(parties),
  law = z.enum(laws),
  group = z.enum(groups),
  portfolio = z.enum(portfolios),
  candidate = z.enum(candidates)
export const factors = [
  'jobs',
  'prices',
  'services',
  'taxes',
  'growth',
  'science',
  'orders',
  'interest',
  'trade',
  'rights',
  'integrity',
  'welfare',
  'investment',
  'mobilization',
  'crisis',
  'promise',
  'fatigue',
  'normalization',
] as const
export type Factor = (typeof factors)[number]
export const motionSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('law'), law, enact: z.boolean() }),
  z.strictObject({ type: z.literal('constitution'), system: systemSchema }),
  z.strictObject({ type: z.literal('budget'), choice: z.enum(budgets) }),
  z.strictObject({ type: z.literal('confidence') }),
  z.strictObject({ type: z.literal('early') }),
])
export type Motion = z.infer<typeof motionSchema>
export const politicalAction = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('submit'), motion: motionSchema }),
  z.strictObject({ kind: z.literal('withdraw') }),
  z.strictObject({ kind: z.literal('appoint'), portfolio, candidate }),
  z.strictObject({ kind: z.enum(['negotiate', 'invite', 'dismiss']), party }),
  z.strictObject({ kind: z.literal('campaign'), programme: z.enum(programmes) }),
  z.strictObject({ kind: z.literal('resign') }),
])
export type PoliticalAction = z.infer<typeof politicalAction>
const distribution = z.record(party, indexScore)
const seatSchema = distribution.refine((d) => parties.reduce((n, k) => n + d[k], 0) === 100)
const entry = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.enum([
      'accession',
      'resignation',
      'defeat',
      'defection',
      'promiseKept',
      'promiseBroken',
      'agreement',
      'alliance',
      'departure',
    ]),
    turn: amount,
    party,
  }),
  z.strictObject({ type: z.enum(['crisis', 'recovery', 'withdrawn']), turn: amount }),
  z.strictObject({ type: z.literal('appointment'), turn: amount, portfolio, candidate }),
  z.strictObject({
    type: z.literal('campaign'),
    turn: amount,
    programme: z.enum(programmes),
    gain: amount.max(30),
  }),
  z.strictObject({
    type: z.literal('division'),
    turn: amount,
    motion: motionSchema,
    votes: indexScore,
    threshold: indexScore,
    passed: z.boolean(),
  }),
  z.strictObject({
    type: z.literal('election'),
    turn: amount,
    party,
    previous: party,
    mandate: indexScore,
  }),
])
export type PoliticalEvent = z.infer<typeof entry>
const change = z.strictObject({ before: indexScore, approval: indexScore, reason: z.enum(factors) })
const body = z.strictObject({
  system: systemSchema,
  ruler: party,
  coalition: z.array(party).max(3),
  allies: z.array(party).max(3),
  seats: seatSchema,
  relations: distribution,
  cabinet: z.record(portfolio, candidate),
  laws: z.record(law, z.boolean()),
  groups: z.record(group, change),
  trust: indexScore,
  previousTrust: indexScore,
  legitimacy: indexScore,
  polarization: indexScore,
  corruption: indexScore,
  freedoms: indexScore,
  efficiency: indexScore,
  courts: indexScore,
  parliamentaryPower: indexScore,
  standing: indexScore,
  capital: indexScore,
  momentum: amount.max(30),
  lastCampaign: amount.nullable(),
  crisis: amount.max(3),
  stressMonths: amount.max(3),
  since: amount,
  nextElection: amount,
  elections: amount,
  transfers: amount,
  migration: z.int(),
  pending: z.strictObject({ motion: motionSchema, due: amount }).nullable(),
  promise: z.strictObject({ party, law, due: amount }).nullable(),
  lastBallot: z
    .strictObject({
      turn: amount,
      ruler: party,
      winner: party,
      oldSeats: seatSchema,
      mandate: indexScore,
      score: indexScore,
      variation: z.int().min(-3).max(3),
    })
    .nullable(),
  events: z.array(entry).max(48),
  history: z
    .array(
      z.strictObject({
        turn: amount,
        trust: indexScore,
        legitimacy: indexScore,
        polarization: indexScore,
      })
    )
    .max(36),
})
export type Domestic = z.infer<typeof body>
export const domesticSchema = z.record(countryId, body)
