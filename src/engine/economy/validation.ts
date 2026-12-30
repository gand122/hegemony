import { debtLimit } from './budget'
import { countries, countryIds, addedIds, startingDebt } from '../../data/countries'
import { byKey, goodIds, goods } from '../../data/resources'
import { industry, sectors } from '../../data/industries'
import { elapsedDays, monthIndex } from '../calendar'
import type { World } from '../model'
import { duration, plantLimit, storageLimit } from './scenario'
import { routeKey, tradable } from './trade'
import { outlay, revenue } from './model'

export function economicIntegrity(world: World) {
  const turn = monthIndex(world.date)
  const { economy: m, tutorial: t } = world.government
  if (
    (['budget', 'delegate', 'observe', 'review', 'save', 'done'].includes(t.step) && !t.before) ||
    t.start > elapsedDays(world.date) ||
    t.reviewAt > turn + 1 ||
    m.nextInvestment > turn + 12 ||
    new Set(m.skip).size !== m.skip.length ||
    m.log.some(
      (x) =>
        x.turn > turn ||
        (x.type === 'supply' &&
          (!tradable.includes(x.good) ||
            x.seller === world.player ||
            x.cost > x.limit ||
            !x.cost ||
            !x.quantity))
    )
  )
    return false
  const count = turn - world.economicStartTurn
  if (
    count < 0 ||
    world.history.length !== Math.min(120, count) ||
    world.history.some((h, i) => h.turn !== turn - world.history.length + i + 1)
  )
    return false
  const routes = new Set<string>()
  for (const r of world.routes) {
    const key = routeKey(r.seller, r.buyer, r.good)
    if (!tradable.includes(r.good) || routes.has(key)) return false
    routes.add(key)
  }
  const imbalance = byKey(goodIds, () => 0)
  let fx = 0,
    startingFx = 0
  for (const id of countryIds) {
    const e = world.countries[id].economy,
      c = countries[id]
    if (
      (count === 0 || (turn === world.politicalStartTurn && addedIds.some((k) => k === id))) !==
        (e.budget === null) ||
      (e.bondBase && e.bondBase !== startingDebt(id)) ||
      e.debt > debtLimit(id, e) ||
      e.privateCapital > c.monthlyExpenses * 3
    )
      return false
    for (const g of goodIds) imbalance[g] += e.market[g].imports - e.market[g].exports
    if (
      goodIds.some(
        (g) =>
          e.market[g].stock > storageLimit(id, g) ||
          e.market[g].price > goods[g][0] * 3 ||
          e.market[g].price < Math.floor(goods[g][0] / 2)
      )
    )
      return false
    const projects = e.projects
    if (
      new Set(projects.map((p) => p.id)).size !== projects.length ||
      projects.some(
        (p) =>
          p.id >= world.decisionSerial ||
          p.firstTurn > turn + 2 ||
          p.firstTurn <= world.economicStartTurn ||
          (p.status === 'materials') !== (p.missing !== null) ||
          p.stages >= duration(p.target, p.kind) ||
          (p.kind === 'modernize' && p.owner !== 'public') ||
          (p.target === 'infrastructure' && (p.owner !== 'public' || p.kind !== 'build'))
      )
    )
      return false
    if (e.infrastructure + 5 * projects.filter((p) => p.target === 'infrastructure').length > 100)
      return false
    for (const s of sectors) {
      const plant = e.plants[s],
        total = plant.public + plant.private
      const orders = projects.filter((p) => p.target === s)
      if (
        plant.lineBatches.length !== industry[s].lines.length ||
        !total ||
        total + orders.filter((p) => p.kind === 'build').length > plantLimit(id, s) ||
        plant.modernized + orders.filter((p) => p.kind === 'modernize').length > total
      )
        return false
    }
    fx += e.fx
    startingFx += c.monthlyRevenue * 2
  }
  const last = world.history.at(-1),
    e = world.countries[world.player].economy
  const report = world.reports.at(-1),
    b = e.budget
  if (
    last &&
    (!report ||
      !b ||
      last.treasury !== e.treasury ||
      last.debt !== e.debt ||
      last.gdp !== e.gdp ||
      last.growth !== e.growth ||
      last.inflation !== e.inflation ||
      last.importShare !== e.importShare ||
      last.unemployment !== e.unemployment ||
      last.balance !== revenue(b) - outlay(b) ||
      report.income !== revenue(b) ||
      report.spent !== outlay(b) ||
      report.opening !== b.openingCash ||
      (report.borrowed ?? 0) !== b.borrowed ||
      (report.repaid ?? 0) !== b.repaid)
  )
    return false
  return fx === startingFx && Object.values(imbalance).every((n) => n === 0)
}
