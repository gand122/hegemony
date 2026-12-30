import { countries, countryIds } from '../../data/countries'
import { goodIds, goods, consumerBasket, type Good } from '../../data/resources'
import { HISTORY_LIMIT, type CountryState, type World } from '../model'
import { closeBudget } from './budget'
import { commissionFinished, type Period } from './production'
import { bounded, rate, references, storageLimit } from './scenario'
import { finishResearch } from '../science/month'
import { openMarkets } from './forecast'
import { executePurchases, manageInvestment, needs, proposals } from './minister'

function settleMarkets(c: CountryState, period: Period) {
  const e = c.economy,
    r = references[c.id]
  let basket = 0,
    baseBasket = 0,
    previousBasket = 0,
    strongestPriceChange = 0,
    imports = 0,
    supply = 0
  let priceGood: Good = 'food'
  for (const g of goodIds) {
    const m = e.market[g],
      [base, , buffer] = goods[g]
    const weight = consumerBasket[g] ?? 0
    m.consumed = Math.min(m.stock, period.household[g])
    m.stock -= m.consumed
    const offered = m.opening + m.produced + m.imports
    const target = base * bounded((m.demand + buffer * r.cycles) / Math.max(1, offered), 0.5, 3)
    m.price = Math.round((2 * m.price + target) / 3)
    const cap = g === 'software' || g === 'defence' ? 0 : storageLimit(c.id, g)
    m.discarded = Math.max(0, m.stock - cap)
    m.stock -= m.discarded
    const priceChange = weight * (m.price - m.previousPrice)
    if (Math.abs(priceChange) > Math.abs(strongestPriceChange)) {
      priceGood = g
      strongestPriceChange = priceChange
    }
    previousBasket += weight * m.previousPrice
    basket += weight * m.price
    baseBasket += weight * base
    imports += m.imports * base
    supply += (m.imports + m.produced) * base
  }
  const cpi = rate(basket, baseBasket)
  e.inflation = rate(cpi - e.cpi, e.cpi)
  e.cpi = cpi
  e.importShare = rate(imports, supply)
  e.unemployment = rate(e.workforce - e.employed, e.workforce)
  e.outputIndex = rate(period.addedValue, r.value)
  e.publicIndex = rate(period.publicValue, r.publicValue)
  e.servicesIndex = Math.round(
    10000 * period.serviceFactor * bounded(c.population / countries[c.id].population, 0.5, 1.5)
  )
  const targetGdp = (countries[c.id].gdp * (0.45 * e.outputIndex + 0.55 * e.servicesIndex)) / 10000
  const next = Math.max(1, Math.round(e.gdp + (targetGdp - e.gdp) / 4))
  e.growth = rate(next - e.gdp, e.gdp)
  const delta = next - e.gdp
  const industrialImpact =
    Math.round((0.45 * ((countries[c.id].gdp * e.outputIndex) / 10000 - e.gdp)) / 4) || 0
  e.gdp = next
  return {
    industry: industrialImpact,
    services: delta - industrialImpact,
    jobs: e.employed - period.previousJobs,
    priceGood,
    priceEffect: rate(strongestPriceChange, previousBasket),
  }
}

export function settleEconomies(world: World, turn: number) {
  const autoProject = world.government.economy.mode === 'full' && proposals(world, turn - 1).invest
  const orders = needs(world)
  const periods = openMarkets(world, turn)
  executePurchases(world, periods, turn, orders)
  finishResearch(world, turn)
  for (const id of countryIds) {
    const c = world.countries[id],
      e = c.economy,
      period = periods[id]
    const causes = settleMarkets(c, period)
    const report = closeBudget(id, e, period.plan, turn)
    commissionFinished(e, period)
    if (id !== world.player) continue
    world.reports.push(report)
    if (world.reports.length > HISTORY_LIMIT) world.reports.shift()
    world.history.push({
      turn,
      causes,
      gdp: e.gdp,
      growth: e.growth,
      inflation: e.inflation,
      unemployment: e.unemployment,
      debt: e.debt,
      treasury: e.treasury,
      balance: report.income - report.spent,
      importShare: e.importShare,
      investment: period.plan.b.industryWorks + period.plan.b.infrastructureWorks,
      completions: period.completed.map(({ target, owner, kind }) => ({ target, owner, kind })),
    })
    if (world.history.length > 120) world.history.shift()
  }
  if (autoProject) manageInvestment(world, turn)
  world.government.economy.skip = []
}
