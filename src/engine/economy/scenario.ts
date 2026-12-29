import { countries, countryIds, type CountryId } from '../../data/countries'
import { specialities, initialRoutes, deposits } from '../../data/economic-scenario'
import { industry, pairs, sectors, type Recipe, type Sector } from '../../data/industries'
import { byKey, goodIds, goods, type Good } from '../../data/resources'
import type { Economy, Market, Plant, Route, Target, Work } from './model'

export const bounded = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x))
export const rate = (n: number, d: number) => (d > 0 ? Math.round((10000 * n) / d) || 0 : 0)
export function valueAdded(line: Recipe) {
  const value = (items: Recipe['inputs']) =>
    pairs(items).reduce((sum, [g, n]) => sum + goods[g][0] * n, 0)
  return Math.max(1, value(line.outputs) - value(line.inputs))
}
function reference(id: CountryId) {
  const c = countries[id]
  const scale = Math.max(3, Math.round(Math.sqrt(c.gdp / 90000)))
  const cycles = 4 * scale
  // Existing port networks can clear the initial contracts under normal upkeep.
  // Actual shipments still require production, freight, stock and money.
  const freightBase = Math.max(
    cycles,
    Math.ceil(initialRoutes.reduce((n, [a, b, , q]) => n + (a === id || b === id ? q : 0), 0) / 2)
  )
  const plants = byKey(sectors, (s) => {
    const [a, b, weak] = specialities[id]
    const count = Math.max(
      2,
      Math.round(scale * (s === a || s === b ? 1.4 : s === weak ? 0.65 : 1))
    )
    const state = bounded(Math.round((count * industry[s].publicShare) / 100), 1, count - 1)
    return { public: state, private: count - state }
  })
  const lines = byKey(sectors, (s) =>
    industry[s].lines.map((line): Recipe => {
      if (s !== 'mining') return line
      const outputs = Object.fromEntries(
        pairs({ ...line.outputs, ...deposits[id] }).filter(([, n]) => n > 0)
      )
      return { ...line, outputs }
    })
  )
  const use = byKey(goodIds, (g) => goods[g][1] * cycles)
  let value = 0,
    publicValue = 0,
    effort = 0
  for (const s of sectors) {
    const n = (plants[s].public + plants[s].private) * 4
    for (const line of lines[s]) {
      value += n * valueAdded(line)
      publicValue += plants[s].public * 4 * valueAdded(line)
      effort += n * industry[s].labour
      for (const [g, q] of pairs(line.inputs)) use[g] += q * n
    }
  }
  const workforce = Math.floor(c.population * 0.6)
  return {
    scale,
    cycles,
    freightBase,
    plants,
    lines,
    use,
    value,
    publicValue,
    workforce,
    workerUnit: Math.max(1, Math.floor((workforce * 0.32) / effort)),
  }
}
export const references = byKey(countryIds, reference)
export const initialRoutesForWorld = (): Route[] =>
  initialRoutes.map(([seller, buyer, good, quantity]) => ({
    seller,
    buyer,
    good,
    quantity,
    shipped: 0,
    price: 0,
    constraint: 'new',
  }))
export const ratedCycles = (p: Pick<Plant, 'public' | 'private' | 'modernized'>) =>
  4 * (p.public + p.private) + 2 * p.modernized
export const storageLimit = (id: CountryId, g: Good) => references[id].cycles * goods[g][2] * 4
export const plantLimit = (id: CountryId, s: Sector) => {
  const p = references[id].plants[s]
  return 3 * (p.public + p.private)
}
export const duration = (target: Target, kind: Work) =>
  target === 'infrastructure'
    ? 5
    : Math.max(2, industry[target].months - (kind === 'modernize' ? 2 : 0))
export function requirements(id: CountryId, target: Target, kind: Work) {
  const infrastructure = target === 'infrastructure'
  return {
    cash: Math.max(
      20,
      Math.ceil(
        countries[id].monthlyExpenses /
          (references[id].scale * (infrastructure || kind === 'modernize' ? 4 : 3))
      )
    ),
    crew: Math.max(1, Math.floor(references[id].workforce * (infrastructure ? 0.003 : 0.004))),
    materials: {
      steel: infrastructure ? 3 : kind === 'modernize' ? 1 : 2,
      equipment: 2,
      electricity: 2,
      ...(kind === 'modernize' ? { electronics: 1 } : {}),
    },
  }
}
export function freshMarket(stock: number, price: number): Market {
  return {
    stock,
    price,
    previousPrice: price,
    opening: stock,
    produced: 0,
    industrial: 0,
    building: 0,
    shipping: 0,
    consumed: 0,
    demand: 0,
    imports: 0,
    exports: 0,
    discarded: 0,
  }
}
export function initialEconomy(
  id: CountryId,
  population: number,
  treasury: number,
  gdp: number,
  bondBase = 0
): Economy {
  const r = references[id],
    c = countries[id]
  const workforce = Math.floor(population * 0.6)
  return {
    gdp,
    treasury,
    debt: bondBase,
    bondBase,
    privateCapital: c.monthlyExpenses,
    fx: c.monthlyRevenue * 2,
    openingFx: c.monthlyRevenue * 2,
    importBill: 0,
    exportSales: 0,
    infrastructure: 50,
    policy: {
      incomeTax: 20,
      businessTax: 20,
      spending: 100,
      industryShare: 15,
      infrastructureShare: 10,
    },
    budget: null,
    market: byKey(goodIds, (g) => freshMarket(r.cycles * goods[g][2], goods[g][0])),
    plants: byKey(
      sectors,
      (s): Plant => ({
        ...r.plants[s],
        modernized: 0,
        lineBatches: r.lines[s].map(() => 0),
        batches: 0,
        capacity: 0,
        workers: 0,
        constraint: 'none',
      })
    ),
    projects: [],
    workforce,
    employed: Math.floor(workforce * 0.94),
    specialists: Math.floor(workforce * (0.06 + c.technologyPotential / 2000)),
    builders: 0,
    servicesJobs: Math.floor(workforce * 0.62),
    cpi: 10000,
    inflation: 0,
    growth: 0,
    unemployment: 600,
    importShare: 0,
    outputIndex: 10000,
    servicesIndex: 10000,
    publicIndex: 10000,
  }
}
