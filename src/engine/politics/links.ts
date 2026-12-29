import { countries, countryIds, type CountryId } from '../../data/countries'
import { institutions, ministers, portfolios } from '../../data/politics'
import type { World } from '../model'
import type { BudgetPlan } from '../economy/budget'
import type { Domestic } from './model'
import { score } from './scenario'

export function cabinetAverage(p: Domestic, key: 'integrity' | 'skill' | 'negotiation') {
  return Math.round(
    portfolios.reduce((n, k) => n + ministers[p.cabinet[k]][key], 0) / portfolios.length
  )
}
export function investmentClimate(p: Domestic) {
  return score(
    0.25 * p.efficiency +
      0.18 * p.courts +
      0.16 * p.trust +
      0.2 * (100 - p.corruption) +
      0.21 * ministers[p.cabinet.economy].skill +
      (p.laws.enterprise ? 10 : 0) -
      p.crisis * 5
  )
}
export function civilAllocation(p: Domestic, services: number) {
  const benefits = p.laws.insurance ? Math.floor(services * 0.06) : 0
  const reserve = p.laws.reserve ? Math.floor(services * 0.04) : 0
  return { benefits, reserve, available: services - benefits - reserve }
}
// All three programmes draw from one service envelope. No extra treasury debit.
export function applyDomesticBudget(p: Domestic, plan: BudgetPlan) {
  const { benefits, reserve, available } = civilAllocation(p, plan.b.services)
  plan.b.benefits = benefits
  plan.b.reserve = reserve
  plan.b.services = available
  plan.retained = Math.floor((plan.retained * (50 + investmentClimate(p))) / 100)
}
export function cooperation(w: World, id: CountryId, other: CountryId) {
  const s = w.domestic[id],
    t = w.domestic[other]
  return (
    Math.round((s.standing + t.standing - 110) / 6) +
    (s.laws.exchange ? 6 : 0) +
    (t.laws.exchange ? 3 : 0)
  )
}
export function mobilization(w: World, id: CountryId) {
  const p = w.domestic[id],
    e = w.countries[id].economy
  const support = (p.trust + p.legitimacy) / 200
  const capacity = institutions[p.system].reserve + (e.budget?.reserve ? 0.35 : 0)
  return Math.floor(
    ((e.workforce * capacity) / 100) * support * (1 - p.polarization / 200) * (p.crisis ? 0.65 : 1)
  )
}
export function attractiveness(w: World, id: CountryId) {
  const p = w.domestic[id],
    e = w.countries[id].economy
  return score(
    0.3 * p.trust +
      0.25 * p.freedoms +
      0.25 * p.efficiency +
      0.2 * (100 - e.unemployment / 100) +
      (p.laws.exchange ? 6 : 0) -
      p.crisis * 4
  )
}
// A closed annual migration clearing. Pair weakest/strongest, measure before moving people.
export function migrate(w: World) {
  const ranked = countryIds
    .map((id) => ({ id, value: attractiveness(w, id) }))
    .sort((a, b) => a.value - b.value)
  for (const id of countryIds) w.domestic[id].migration = 0
  for (let i = 0; i < Math.floor(ranked.length / 2); i++) {
    const from = ranked[i]!,
      to = ranked[ranked.length - 1 - i]!
    const gap = to.value - from.value
    if (gap <= 5) break
    const source = w.countries[from.id],
      destination = w.countries[to.id]
    const n = Math.max(
      0,
      Math.min(
        Math.floor(
          Math.min(source.population, destination.population) * Math.min(0.002, (gap - 5) / 20000)
        ),
        source.population - Math.floor(countries[from.id].population * 0.5),
        Math.floor(countries[to.id].population * 1.5) - destination.population
      )
    )
    source.population -= n
    destination.population += n
    w.domestic[from.id].migration = -n
    w.domestic[to.id].migration = n
  }
}
