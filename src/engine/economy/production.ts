import { countries } from '../../data/countries'
import { industry, pairs, sectors } from '../../data/industries'
import { byKey, goodIds, goods } from '../../data/resources'
import { bonus } from '../science/rules'
import type { ScienceState } from '../science/model'
import type { CountryState } from '../model'
import type { BudgetPlan } from './budget'
import {
  bounded,
  duration,
  freshMarket,
  references,
  requirements,
  ratedCycles,
  valueAdded,
} from './scenario'
import type { Plant, Project } from './model'

export function prepareCountry(c: CountryState, plan: BudgetPlan) {
  const id = c.id,
    e = c.economy,
    base = countries[id],
    r = references[id]
  const prior = e.budget,
    previousJobs = e.employed
  e.openingFx = e.fx
  e.importBill = 0
  e.exportSales = 0
  const industryCare = prior ? prior.industryUpkeep / (base.monthlyExpenses * 0.15) : 1
  const roadCare = prior ? prior.infrastructureUpkeep / (base.monthlyExpenses * 0.1) : 1
  const services = plan.b.services / (base.monthlyExpenses * 0.75)
  const serviceFactor = bounded(
    0.72 + 0.28 * services + (20 - e.policy.incomeTax) * 0.003,
    0.45,
    1.35
  )
  const workforce = Math.floor(c.population * 0.6)
  e.workforce = workforce
  e.specialists = Math.floor(workforce * (0.06 + c.technologyPotential / 2000))
  e.builders = 0
  e.servicesJobs = Math.min(workforce, Math.floor(r.workforce * 0.62 * serviceFactor))
  e.employed = e.servicesJobs
  const household = byKey(goodIds, (g) => {
    const m = e.market[g]
    const realDemand =
      g === 'defence'
        ? services
        : (c.population / base.population) *
          bounded(1 + (20 - e.policy.incomeTax) * 0.009, 0.65, 1.25)
    const demand = Math.round(
      r.cycles * goods[g][1] * realDemand * bounded(goods[g][0] / m.price, 0.6, 1.35)
    )
    e.market[g] = freshMarket(m.stock, m.price)
    e.market[g].demand = demand
    return demand
  })
  return {
    plan,
    household,
    serviceFactor,
    previousJobs,
    completed: [] as Project[],
    addedValue: 0,
    publicValue: 0,
    readiness: (0.84 + 0.16 * industryCare) * (0.8 + e.infrastructure / 250),
    freightLeft: Math.floor(r.freightBase * (1 + e.infrastructure / 50) * (0.55 + 0.45 * roadCare)),
  }
}
export type Period = ReturnType<typeof prepareCountry>

export function progressProjects(c: CountryState, period: Period, turn: number) {
  const e = c.economy,
    p = period.plan
  for (const project of e.projects) {
    if (turn < project.firstTurn) continue
    const req = requirements(c.id, project.target, project.kind)
    const publicCost = project.owner === 'private' ? Math.ceil(req.cash / 2) : req.cash
    const infra = project.target === 'infrastructure'
    const available = infra
      ? p.infrastructure - p.b.infrastructureWorks
      : p.industry - p.b.industryWorks
    for (const [g, q] of pairs(req.materials)) e.market[g].demand += q
    const missing = pairs(req.materials).find(([g, q]) => e.market[g].stock < q)
    project.missing = null
    if (available < publicCost) project.status = 'budget'
    else if (e.privateCapital < req.cash - publicCost) project.status = 'capital'
    else if (
      req.crew + e.builders > Math.floor(e.specialists * 0.1) ||
      req.crew + e.employed > e.workforce
    )
      project.status = 'specialists'
    else if (missing) {
      project.status = 'materials'
      project.missing = missing[0]
    } else {
      for (const [g, q] of pairs(req.materials)) {
        e.market[g].stock -= q
        e.market[g].building += q
      }
      if (infra) p.b.infrastructureWorks += publicCost
      else p.b.industryWorks += publicCost
      e.privateCapital -= req.cash - publicCost
      e.employed += req.crew
      e.builders += req.crew
      project.stages++
      project.status = 'working'
      if (project.stages === duration(project.target, project.kind)) period.completed.push(project)
    }
  }
}

export function produce(c: CountryState, period: Period, science: ScienceState) {
  const id = c.id,
    e = c.economy,
    r = references[id]
  for (const s of sectors) {
    const plant = e.plants[s],
      spec = industry[s]
    const privateActivity = bounded(1 + (20 - e.policy.businessTax) * 0.009, 0.65, 1.15)
    const reserve = s === 'energy' && c.resources.energyReserve < 25 ? 0.9 : 1
    const sites = plant.public + plant.private
    const physical = ratedCycles(plant) + bonus(science, 'capacity', s)
    const labourSaving = bonus(science, 'labour', s)
    const available = Math.min(
      physical,
      Math.floor(
        physical *
          ((plant.public + plant.private * privateActivity) / sites) *
          period.readiness *
          reserve
      )
    )
    plant.capacity = physical * spec.lines.length
    plant.batches = 0
    plant.lineBatches = []
    plant.workers = 0
    plant.constraint = available < physical ? 'readiness' : 'none'
    let largestGap = physical - available
    for (const line of r.lines[s]) {
      // Совместная добыча отвечает на наиболее дефицитный из побочных продуктов.
      const wanted = Math.max(
        0,
        ...pairs(line.outputs).map(([g, q]) =>
          Math.ceil((r.use[g] + r.cycles * goods[g][2] - e.market[g].stock) / q)
        )
      )
      const planned = Math.min(available, wanted)
      const crew = Math.max(
        1,
        Math.ceil(
          (r.workerUnit * spec.labour * (100 - labourSaving)) /
            100 /
            (1 + (0.2 * plant.modernized) / sites)
        )
      )
      let batches = Math.min(planned, Math.floor((e.workforce - e.employed) / crew))
      let limit: Plant['constraint'] =
        batches < planned ? 'labour' : wanted < available ? 'demand' : 'none'
      for (const [g, q] of pairs(line.inputs)) {
        const m = e.market[g]
        m.demand += q * planned
        const feasible = Math.floor(m.stock / q)
        if (feasible < batches) {
          batches = feasible
          limit = g
        }
      }
      for (const [g, q] of pairs(line.inputs)) {
        e.market[g].stock -= q * batches
        e.market[g].industrial += q * batches
      }
      for (const [g, q] of pairs(line.outputs)) {
        e.market[g].stock += q * batches
        e.market[g].produced += q * batches
      }
      const gap = available - batches
      if (gap > largestGap) {
        plant.constraint = limit
        largestGap = gap
      }
      const va = batches * valueAdded(line)
      period.addedValue += va
      period.publicValue += (va * plant.public) / (plant.public + plant.private * privateActivity)
      plant.lineBatches.push(batches)
      plant.batches += batches
      plant.workers += crew * batches
      e.employed += crew * batches
    }
  }
}
export function commissionFinished(e: CountryState['economy'], period: Period) {
  for (const project of period.completed) {
    if (project.target === 'infrastructure') e.infrastructure = Math.min(100, e.infrastructure + 5)
    else if (project.kind === 'modernize') e.plants[project.target].modernized++
    else e.plants[project.target][project.owner]++
  }
  e.projects = e.projects.filter((project) => !period.completed.includes(project))
}
