import { z } from 'zod'
import { amount, countryId } from '../data/countries'

export const RULESET = 'foundation-1' as const
export const HISTORY_LIMIT = 24
export const seedSchema = z.string().trim().min(1).max(96)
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

export const worldShape = {
  ruleset: z.literal(RULESET),
  seed: seedSchema,
  player: countryId,
  turn: amount,
  treasury: z.record(countryId, amount),
  reports: z.array(reportSchema).max(HISTORY_LIMIT),
}
export const worldSchema = z.strictObject(worldShape).superRefine((s, ctx) => {
  const count = s.reports.length
  const last = s.reports.at(-1)
  const brokenChain = s.reports.some(
    (r, i) =>
      r.turn !== s.turn - count + i + 1 || (i > 0 && s.reports[i - 1]?.closing !== r.opening)
  )
  if (
    count !== Math.min(s.turn, HISTORY_LIMIT) ||
    brokenChain ||
    (last && last.closing !== s.treasury[s.player])
  ) {
    ctx.addIssue({ code: 'custom', message: 'INVALID_LEDGER' })
  }
})
export type World = z.infer<typeof worldSchema>
export type Report = z.infer<typeof reportSchema>
