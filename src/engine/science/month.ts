import { inOffice } from '../politics/scenario'
import { countries, countryIds, type CountryId } from '../../data/countries'
import { catalog, technologyIds, type Tech } from '../../data/technologies'
import { rank } from '../government/mandate'
import type { World } from '../model'
import type { BudgetPlan } from '../economy/budget'
import { block, cost, fee, limit, fundingPlan, equipment, benefit } from './rules'
import type { ScienceState } from './model'

// Выбор проекта правительством ИИ. Стадии, цены и ограничения общие для всех.
function governmentProject(w: World, id: CountryId) {
  const s = w.science[id]
  const first = s.queue[0]
  if (first && !block(w, id, first)) return
  const options = technologyIds.map((tech, i) => ({
    action: tech,
    risk: 'strategic' as const,
    utility: block(w, id, tech)
      ? 0
      : 100 +
        s.progress[tech].stage * 25 +
        (s.progress[tech].paid ? 30 : 0) -
        ((i + countryIds.indexOf(id)) % technologyIds.length),
  }))
  const choice = rank(options)[0]
  s.queue = choice ? [choice.action] : []
}
export function researchPlan(w: World, id: CountryId, plan: BudgetPlan) {
  const s = w.science[id]
  const tech = s.queue[0] ?? null
  const ceiling = limit(plan.b.services, s)
  const { training, research } = fundingPlan(w, id, ceiling, tech)
  const units =
    tech && research && !s.progress[tech].paid ? equipment(tech, s.progress[tech].stage) : 0
  // Перераспределение из строки услуг, без второго списания со счёта.
  plan.b.research = training + research
  plan.b.services -= training + research
  s.last = { tech, training, research, equipment: units, license: 0 }
}
export function spendEquipment(w: World, id: CountryId) {
  const count = w.science[id].last.equipment
  const market = w.countries[id].economy.market.equipment
  market.demand += count
  market.stock -= count
  market.building += count
}
function train(s: ScienceState, points: number) {
  s.trainingProgress += points
  while (s.trainingProgress >= 100) {
    s.trainingProgress -= 100
    s.labs = Math.min(10, s.labs + 1)
    s.education = Math.min(100, s.education + 4)
  }
}
function transferLicense(w: World, id: CountryId) {
  const s = w.science[id]
  if (!s.purchase) return
  const { partner, tech } = s.purchase,
    buyer = w.countries[id].economy,
    seller = w.countries[partner].economy
  const price = fee(tech)
  if (s.progress[tech].stage === 4) {
    s.purchase = null
    return
  }
  if (buyer.fx < price || w.science[partner].controls.includes(id)) return
  s.last.license = price
  buyer.fx -= price
  buyer.importBill += price
  seller.fx += price
  seller.exportSales += price
  s.progress[tech].licensor = partner
  s.purchase = null
}
function exchange(w: World, id: CountryId, tech: Tech) {
  const s = w.science[id]
  if (s.joint?.tech !== tech) return
  const partner = w.science[s.joint.partner]
  // Совместная программа даёт принимающей стороне темп, партнёру — подготовку кадров.
  train(partner, 8)
  if (++s.joint.months < 6) return
  s.joint.months = 0
  const attraction = (state: ScienceState) => state.education + state.funding * 4 + state.training
  const difference = attraction(s) - attraction(partner)
  if (!difference) return
  const [from, to] = difference > 0 ? [partner, s] : [s, partner]
  if (from.migration > -5 && to.migration < 5) {
    from.migration--
    to.migration++
  }
}

export function finishResearch(w: World, turn: number) {
  for (const id of countryIds) {
    const s = w.science[id],
      c = w.countries[id]
    const { tech, training, research } = s.last
    if (training)
      train(s, Math.min(25, Math.ceil((1000 * training) / countries[id].monthlyExpenses)))
    if (tech && research) {
      exchange(w, id, tech)
      const p = s.progress[tech]
      p.paid += research
      if (p.paid === cost(tech, p.stage)) {
        p.paid = 0
        p.stage++
        s.history.push({ tech, stage: p.stage, turn })
        if (s.history.length > 24) s.history.shift()
        if (p.stage === 4) {
          s.queue.shift()
          if (s.joint?.tech === tech) s.joint = null
        }
        c.technologyPotential = Math.min(100, c.technologyPotential + 1)
        if (catalog[tech].effect === 'strategic')
          c.militaryPotential = Math.min(
            100,
            c.militaryPotential + benefit(tech, p.stage) - benefit(tech, p.stage - 1)
          )
      }
    }
    transferLicense(w, id)
  }
  for (const id of countryIds) {
    if (id !== w.player || (!inOffice(w) && !w.science[id].queue.length)) governmentProject(w, id)
  }
}
