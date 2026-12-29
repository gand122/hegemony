import { z } from 'zod'
import { amount, countryId, indexScore } from '../../data/countries'
import { sectors } from '../../data/industries'
import { goodIds } from '../../data/resources'

export const goodSchema = z.enum(goodIds)
export const sectorSchema = z.enum(sectors)
export const targetSchema = z.union([sectorSchema, z.literal('infrastructure')])
export const ownershipSchema = z.enum(['public', 'private'])
export type Target = z.infer<typeof targetSchema>
export type Ownership = z.infer<typeof ownershipSchema>
export const policySchema = z
  .strictObject({
    incomeTax: z.int().min(0).max(50),
    businessTax: z.int().min(0).max(50),
    spending: z.int().min(50).max(150),
    industryShare: indexScore,
    infrastructureShare: indexScore,
  })
  .refine((p) => p.industryShare + p.infrastructureShare <= 100)
export type Policy = z.infer<typeof policySchema>

export const marketSchema = z
  .strictObject({
    stock: amount,
    price: z.int().positive(),
    previousPrice: z.int().positive(),
    opening: amount,
    produced: amount,
    industrial: amount,
    building: amount,
    shipping: amount,
    consumed: amount,
    demand: amount,
    imports: amount,
    exports: amount,
    discarded: amount,
  })
  .refine(
    (m) =>
      Number.isSafeInteger(m.opening + m.produced + m.imports) &&
      m.stock ===
        m.opening +
          m.produced +
          m.imports -
          m.exports -
          m.industrial -
          m.building -
          m.shipping -
          m.consumed -
          m.discarded
  )
export type Market = z.infer<typeof marketSchema>

const plantSchema = z
  .strictObject({
    public: amount,
    private: amount,
    modernized: amount,
    lineBatches: z.array(amount).min(1).max(3),
    capacity: amount,
    batches: amount,
    workers: amount,
    constraint: z.enum(['none', 'demand', 'labour', 'readiness', ...goodIds]),
  })
  .refine(
    (p) =>
      p.lineBatches.reduce((sum, n) => sum + n, 0) === p.batches &&
      p.batches <= p.capacity &&
      p.modernized <= p.public + p.private
  )
export type Plant = z.infer<typeof plantSchema>
export const workSchema = z.enum(['build', 'modernize'])
export type Work = z.infer<typeof workSchema>
export const projectSchema = z.strictObject({
  id: amount,
  firstTurn: z.int().positive(),
  target: targetSchema,
  owner: ownershipSchema,
  kind: workSchema,
  missing: goodSchema.nullable(),
  stages: amount,
  status: z.enum(['queued', 'working', 'budget', 'specialists', 'materials', 'capital']),
})
export type Project = z.infer<typeof projectSchema>
export const routeSchema = z
  .strictObject({
    seller: countryId,
    buyer: countryId,
    good: goodSchema,
    quantity: z.int().min(1).max(200),
    shipped: amount,
    price: amount,
    constraint: z.enum(['new', 'none', 'stock', 'storage', 'logistics', 'funds', 'restricted']),
  })
  .refine((r) => r.seller !== r.buyer && r.shipped <= r.quantity)
export type Route = z.infer<typeof routeSchema>
export const budgetSchema = z.strictObject({
  wages: amount,
  profits: amount,
  dividends: amount,
  services: amount,
  research: amount.optional(),
  benefits: amount.optional(),
  reserve: amount.optional(),
  interest: amount,
  industryUpkeep: amount,
  infrastructureUpkeep: amount,
  industryWorks: amount,
  infrastructureWorks: amount,
  refunds: amount,
  borrowed: amount,
  repaid: amount,
  openingDebt: amount,
  openingCash: amount,
  planned: amount,
})
export type Budget = z.infer<typeof budgetSchema>
export function revenue(b: Budget) {
  return b.wages + b.profits + b.dividends
}
export function outlay(b: Budget) {
  return (
    b.services +
    (b.research ?? 0) +
    (b.benefits ?? 0) +
    (b.reserve ?? 0) +
    b.interest +
    b.industryUpkeep +
    b.infrastructureUpkeep +
    b.industryWorks +
    b.infrastructureWorks +
    b.refunds
  )
}
export const economicSchema = z
  .strictObject({
    treasury: amount,
    gdp: amount,
    debt: amount,
    bondBase: amount.optional(),
    fx: amount,
    openingFx: amount,
    importBill: amount,
    exportSales: amount,
    privateCapital: amount,
    infrastructure: indexScore,
    policy: policySchema,
    budget: budgetSchema.nullable(),
    market: z.record(goodSchema, marketSchema),
    plants: z.record(sectorSchema, plantSchema),
    projects: z.array(projectSchema).max(6),
    workforce: amount,
    employed: amount,
    specialists: amount,
    builders: amount,
    servicesJobs: amount,
    cpi: z.int().positive(),
    inflation: z.int(),
    growth: z.int(),
    unemployment: amount.max(10000),
    importShare: amount.max(10000),
    outputIndex: amount,
    servicesIndex: amount,
    publicIndex: amount,
  })
  .superRefine((e, ctx) => {
    const b = e.budget
    if (
      e.fx !== e.openingFx + e.exportSales - e.importBill ||
      e.employed > e.workforce ||
      e.builders > e.specialists ||
      e.specialists > e.workforce ||
      (b &&
        (b.repaid > b.openingDebt ||
          (b.repaid > 0 && b.borrowed > 0) ||
          b.planned < outlay(b) - b.refunds ||
          e.debt !== b.openingDebt + b.borrowed - b.repaid ||
          e.treasury !== b.openingCash + revenue(b) + b.borrowed - outlay(b) - b.repaid))
    )
      ctx.addIssue({ code: 'custom', message: 'INVALID_NATIONAL_ACCOUNTS' })
  })
export type Economy = z.infer<typeof economicSchema>
export const historySchema = z.strictObject({
  turn: z.int().positive(),
  gdp: amount,
  growth: z.int(),
  inflation: z.int(),
  unemployment: amount.max(10000),
  treasury: amount,
  debt: amount,
  balance: z.int(),
  importShare: amount.max(10000),
  investment: amount,
  causes: z.strictObject({
    industry: z.int(),
    services: z.int(),
    jobs: z.int(),
    priceGood: goodSchema,
    priceEffect: z.int(),
  }),
  completions: z
    .array(z.strictObject({ target: targetSchema, owner: ownershipSchema, kind: workSchema }))
    .max(6),
})
export type EconomicPoint = z.infer<typeof historySchema>
