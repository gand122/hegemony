import { catalog, technologyIds, type Tech, type Effect } from '../../data/technologies'
import { countries, countryIds, type CountryId } from '../../data/countries'
import type { Sector } from '../../data/industries'
import type { Good } from '../../data/resources'
import type { World } from '../model'
import type { ScienceState } from './model'
import { cooperation } from '../politics/links'
import { planBudget } from '../economy/budget'
import { rank } from '../government/mandate'
import { strategies } from '../../data/strategies'
import { monthIndex } from '../calendar'
import { bounded } from '../economy/scenario'

export const phasePercent = [20, 20, 30, 30] as const
export function cost(tech: Tech, stage: number) {
  return (catalog[tech].researchCost * (phasePercent[stage] ?? 0)) / 100
}
export function equipment(tech: Tech, stage: number) {
  return [0, 1, 2, Math.ceil(catalog[tech].sites / 2)][stage] ?? 0
}
export const fee = (tech: Tech) => Math.ceil(catalog[tech].researchCost * 0.15)
export const controlledGoods: Good[] = ['equipment', 'chips', 'electronics', 'robots']
export function restricted(w: World, from: CountryId, to: CountryId, good: Good) {
  return controlledGoods.includes(good) && w.science[from].controls.includes(to)
}
export function benefit(tech: Tech, stage: number) {
  return stage === 4 ? catalog[tech].bonus : stage === 3 ? Math.ceil(catalog[tech].bonus / 2) : 0
}
export function bonus(s: ScienceState, effect: Effect, industry?: Sector) {
  let sum = 0
  for (const t of technologyIds)
    if (catalog[t].effect === effect && (!industry || industry === catalog[t].industry))
      sum += benefit(t, s.progress[t].stage)
  return sum
}
export function metrics(w: World, id: CountryId) {
  const s = w.science[id],
    c = w.countries[id]
  const teams = Math.max(
    0,
    Math.floor(c.economy.specialists / 1000000) + Math.floor(s.education / 10) + s.migration
  )
  const stages = technologyIds.reduce((v, t) => v + s.progress[t].stage, 0)
  const potential = Math.round(
    bounded(
      0.3 * s.education +
        2 * s.labs +
        Math.min(15, teams) +
        stages * 0.4 +
        Math.min(10, s.funding) +
        (s.joint ? 4 : 0),
      0,
      100
    )
  )
  return { teams, potential, stages }
}
export function limit(services: number, s: ScienceState) {
  return Math.floor((services * s.funding) / 100)
}
export function forecastLimit(w: World, id: CountryId) {
  return limit(
    planBudget(id, w.countries[id].economy, w.seed, monthIndex(w.date) + 1, w.domestic[id]).b
      .services,
    w.science[id]
  )
}
export function rate(w: World, id: CountryId, tech: Tech) {
  const s = w.science[id],
    partner = s.joint?.tech === tech ? s.joint.partner : null
  const collaboration = partner
    ? Math.max(0, Math.round(w.science[partner].education / 3) + cooperation(w, id, partner))
    : 0
  const license = s.progress[tech].licensor ? 40 : 0
  const base = 40 + s.education + 15 * s.labs + Math.min(50, metrics(w, id).teams * 2)
  return s.funding === 0
    ? 0
    : Math.floor(
        (base * (0.6 + 0.08 * s.funding) * (100 + bonus(s, 'research') + collaboration + license)) /
          100
      )
}
export function requirements(tech: Tech, stage: number) {
  const spec = catalog[tech]
  return {
    teams: spec.teams + Math.max(0, stage - 1),
    labs: spec.labs,
    infrastructure: spec.infrastructure + Math.max(0, stage - 1) * 5,
    gdp: spec.gdp,
    sites: stage === 3 ? spec.sites : stage === 2 ? Math.ceil(spec.sites / 2) : 0,
    equipment: equipment(tech, stage),
  }
}
export function missing(s: ScienceState, tech: Tech, stage: number) {
  return catalog[tech].prerequisites.filter((t) => s.progress[t].stage < (stage >= 2 ? 3 : 2))
}
export function checks(w: World, id: CountryId, tech: Tech) {
  const s = w.science[id],
    p = s.progress[tech],
    e = w.countries[id].economy
  const plant = e.plants[catalog[tech].industry]
  const need = requirements(tech, p.stage)
  const available = {
    teams: metrics(w, id).teams,
    labs: s.labs,
    infrastructure: e.infrastructure,
    gdp: Math.floor((e.gdp * 100) / countries[id].gdp),
    sites: plant.public + plant.private,
    equipment: e.market.equipment.stock,
  }
  if (p.paid) need.equipment = 0
  return (Object.keys(need) as (keyof typeof need)[]).map((key) => ({
    key,
    need: need[key],
    available: available[key],
    ok: available[key] >= need[key],
  }))
}
export function block(w: World, id: CountryId, tech: Tech) {
  const s = w.science[id],
    p = s.progress[tech]
  if (p.stage === 4) return 'completed'
  if (missing(s, tech, p.stage).length) return 'prerequisites'
  return checks(w, id, tech).find((row) => !row.ok)?.key ?? null
}
export function fundingPlan(w: World, id: CountryId, ceiling: number, tech: Tech | null) {
  const s = w.science[id]
  const training =
    s.education >= 100 && s.labs === 10
      ? 0
      : Math.min(
          Math.floor((ceiling * s.training) / 100),
          Math.ceil(countries[id].monthlyExpenses / 40)
        )
  const capacity = tech ? Math.min(ceiling - training, rate(w, id, tech)) : 0
  const research =
    tech && !block(w, id, tech)
      ? Math.min(capacity, cost(tech, s.progress[tech].stage) - s.progress[tech].paid)
      : 0
  return { capacity, research, training }
}
export function recommend(w: World) {
  const s = w.science[w.player]
  const industry = strategies[w.government.economy.strategy].target
  return rank(
    technologyIds.map((tech) => ({
      action: tech,
      risk: 'strategic' as const,
      utility:
        s.queue.includes(tech) || block(w, w.player, tech)
          ? 0
          : 100 +
            (catalog[tech].industry === industry ? 100 : 0) +
            s.progress[tech].stage * 10 +
            technologyIds.filter((t) => catalog[t].prerequisites.includes(tech)).length * 10 -
            catalog[tech].researchCost / 100,
    }))
  )[0]?.action
}
export function canQueue(w: World, tech: Tech) {
  const s = w.science[w.player]
  if (s.queue.includes(tech)) return 'queued'
  if (s.queue.length >= 6) return 'full'
  return block(w, w.player, tech)
}

export function dealBlock(w: World, tech: Tech, partner: CountryId, action: 'joint' | 'license') {
  const id = w.player,
    s = w.science[id],
    other = w.science[partner]
  if (id === partner) return 'self'
  if (s.progress[tech].stage === 4) return 'completed'
  if (other.controls.includes(id) || (action === 'joint' && s.controls.includes(partner)))
    return 'restricted'
  if (missing(s, tech, s.progress[tech].stage).length) return 'prerequisites'
  if (action === 'license') {
    if (other.progress[tech].stage < 2) return 'noPrototype'
    if (s.purchase || s.progress[tech].licensor) return 'licensed'
    if (w.countries[id].economy.fx < fee(tech)) return 'funds'
  } else {
    if (s.joint) return 'partnerBusy'
    if (!s.queue.includes(tech)) return 'notQueued'
    if (missing(other, tech, 0).length) return 'partnerNeeds'
  }
  return null
}

export function scienceIntegrity(w: World) {
  let migration = 0
  for (const id of countryIds) {
    const s = w.science[id],
      e = w.countries[id].economy
    migration += s.migration
    if (
      new Set(s.queue).size !== s.queue.length ||
      new Set(s.controls).size !== s.controls.length ||
      s.controls.includes(id) ||
      (s.joint &&
        (!s.queue.includes(s.joint.tech) ||
          s.joint.partner === id ||
          s.controls.includes(s.joint.partner) ||
          w.science[s.joint.partner].controls.includes(id) ||
          missing(w.science[s.joint.partner], s.joint.tech, 0).length)) ||
      (s.purchase &&
        (s.purchase.partner === id ||
          w.science[s.purchase.partner].controls.includes(id) ||
          w.science[s.purchase.partner].progress[s.purchase.tech].stage < 2 ||
          s.progress[s.purchase.tech].licensor ||
          s.progress[s.purchase.tech].stage === 4 ||
          missing(s, s.purchase.tech, 0).length)) ||
      s.history.some(
        (x) => x.turn > monthIndex(w.date) || x.stage < 1 || x.stage > s.progress[x.tech].stage
      ) ||
      (e.budget?.research ?? 0) !== s.last.training + s.last.research ||
      s.last.license > e.importBill ||
      (s.last.research > 0 && !s.last.tech) ||
      (s.last.equipment > 0 && !s.last.research) ||
      s.last.equipment > e.market.equipment.building
    )
      return false
    for (const t of technologyIds) {
      const p = s.progress[t]
      if (
        (p.stage === 4 ? p.paid !== 0 || s.queue.includes(t) : p.paid >= cost(t, p.stage)) ||
        (p.licensor && (p.licensor === id || w.science[p.licensor].progress[t].stage < 2)) ||
        ((p.stage || p.paid || p.licensor || s.queue.includes(t)) &&
          missing(s, t, p.paid ? p.stage : Math.max(0, p.stage - 1)).length)
      )
        return false
      // Даже импорт сохранения не заменяет установленные линии.
      const plant = e.plants[catalog[t].industry]
      if (p.stage >= 3 || p.paid) {
        const need = requirements(t, p.paid ? p.stage : p.stage - 1)
        if (
          plant.public + plant.private < need.sites ||
          e.infrastructure < need.infrastructure ||
          s.labs < need.labs
        )
          return false
      }
    }
  }
  return migration === 0
}
