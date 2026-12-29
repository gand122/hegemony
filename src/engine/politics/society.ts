import { countries, profile, type CountryId } from '../../data/countries'
import { groups, institutions, ministers, type Group } from '../../data/politics'
import type { World } from '../model'
import { influence, score, bloc, seats } from './scenario'
import { investmentClimate, cabinetAverage } from './links'
import type { Factor } from './model'

// Opinion is inertial. Each month applies a bounded step toward the current target.
export function approach(now: number, target: number, divisor: number, maxStep: number) {
  const gap = score(target) - now
  return now + Math.sign(gap) * Math.min(maxStep, Math.ceil(Math.abs(gap) / divisor))
}
type Drivers = Partial<Record<Factor, number>>
export function opinionDrivers(
  w: World,
  id: CountryId,
  turn: number,
  pledge: number
): Record<Group, Drivers> {
  const c = w.countries[id],
    e = c.economy,
    p = w.domestic[id],
    budget = e.budget!,
    base = countries[id]
  const raw = profile(id)
  const jobs = Math.max(-28, Math.min(9, (900 - e.unemployment) / 85))
  const prices = Math.max(-24, Math.min(5, (10000 - e.cpi) / 420 - e.inflation / 90))
  const services = Math.max(
    -30,
    Math.min(14, (budget.services / (base.monthlyExpenses * 0.75) - 1) * 36)
  )
  const taxes = (20 - e.policy.incomeTax) * 0.68
  const profits = (20 - e.policy.businessTax) * 0.8
  const growth = Math.max(-17, Math.min(12, (e.gdp / base.gdp - 0.88) * 30 + e.growth / 80))
  const trade =
    (w.routes.filter((r) => (r.seller === id || r.buyer === id) && r.shipped > 0).length - 1) *
      1.5 +
    (p.standing - 55) / 6
  const interest = 4 - Math.min(24, (budget.interest / base.monthlyExpenses) * 100)
  const science = Math.min(
    14,
    ((budget.research ?? 0) * 180) / base.monthlyExpenses + (c.technologyPotential - 60) / 8
  )
  const orders = Math.min(
    12,
    ((budget.industryWorks + budget.infrastructureWorks) * 65) / base.monthlyExpenses
  )
  const rights = (p.freedoms - 55) / 5
  const integrity = (50 - p.corruption) / 7 + (p.efficiency - 60) / 8
  const welfare = (budget.benefits ?? 0) > 0 ? 8 + ministers[p.cabinet.society].skill / 20 : 0
  const mobilization = budget.reserve ? -5 : 0
  const investment = (investmentClimate(p) - 58) / 3
  // Annual inflation in the atlas is an initial pressure, not a monthly price movement.
  const legacy = Math.max(0, 1 - (turn - w.politicalStartTurn) / 24)
  const carry =
    legacy *
    Math.min(
      22,
      Math.max(0, (raw?.inflation ?? 3) - 3) * 0.35 + Math.max(0, -(raw?.balance ?? -4) - 4)
    )
  const common: Drivers = {
    integrity,
    crisis: -p.crisis * 3,
    promise: pledge * 2,
    fatigue: -Math.min(12, (turn - p.since) / 18),
  }
  const safety = budget.reserve ? 6 : 0
  return {
    workers: {
      ...common,
      jobs: 1.45 * jobs,
      prices: prices - carry,
      orders,
      taxes,
      welfare,
      mobilization,
    },
    services: {
      ...common,
      jobs,
      services,
      taxes,
      prices: prices - carry,
      welfare: welfare / 2,
      rights: rights / 2,
    },
    rural: {
      ...common,
      services,
      prices: prices * 1.3 - carry,
      trade,
      orders,
      mobilization: safety / 2,
      welfare,
    },
    specialists: {
      ...common,
      science,
      rights: 1.5 * rights,
      jobs: jobs / 2,
      taxes,
      trade,
      prices: prices - carry,
      mobilization,
    },
    retired: {
      ...common,
      prices: prices * 1.6 - carry,
      services: 1.4 * services,
      welfare: 1.5 * welfare,
      interest,
    },
    business: { ...common, prices: prices - carry, growth, investment, taxes: profits, trade },
    industry: {
      ...common,
      orders: 2 * orders,
      growth,
      taxes: profits,
      mobilization: safety,
      investment,
    },
    finance: {
      ...common,
      interest: interest * 1.4,
      taxes: profits,
      trade,
      investment,
      growth,
      prices: prices - carry,
    },
  }
}
export function updateInstitutions(w: World, id: CountryId) {
  const p = w.domestic[id],
    rule = institutions[p.system],
    c = w.countries[id],
    e = c.economy
  const weights = influence(id, p)
  const eliteApproval =
    groups.reduce((sum, key) => sum + p.groups[key].approval * weights[key], 0) / 100
  const integrity = cabinetAverage(p, 'integrity')
  const skills = cabinetAverage(p, 'skill')
  const stability = countries[id].stability
  const finance = e.budget!
  const oversight = p.laws.audit ? 14 : 0
  const justice = ministers[p.cabinet.justice].skill
  p.freedoms = approach(
    p.freedoms,
    rule.freedoms + (p.laws.liberty ? 15 : 0) - (p.laws.reserve ? 4 : 0),
    4,
    3
  )
  p.parliamentaryPower = approach(
    p.parliamentaryPower,
    0.65 * p.freedoms + 0.35 * (100 - rule.bias * 6) + oversight / 2,
    6,
    2
  )
  p.courts = approach(p.courts, (p.freedoms + p.parliamentaryPower + justice) / 3 + oversight, 6, 2)
  p.corruption = approach(
    p.corruption,
    78 - 0.3 * p.courts - 0.16 * p.parliamentaryPower - 0.26 * integrity - oversight + 2 * p.crisis,
    7,
    2
  )
  const funding = Math.min(1, finance.services / (countries[id].monthlyExpenses * 0.75))
  const staff = (skills + c.technologyPotential) / 2
  p.efficiency = approach(
    p.efficiency,
    17 + staff * 0.6 + funding * 15 - p.corruption * 0.25 + rule.administration - p.crisis * 4,
    5,
    3
  )
  const values = groups.map((g) => p.groups[g].approval)
  const gap = Math.max(...values) - Math.min(...values)
  p.polarization = approach(
    p.polarization,
    20 +
      gap * 0.55 +
      (100 - p.trust) * 0.22 +
      (100 - p.freedoms) * 0.16 +
      p.crisis * 6 -
      (p.laws.liberty ? 6 : 0),
    5,
    3
  )
  const parliament = seats(p, bloc(p))
  const mandate =
    0.46 * p.trust +
    0.22 * eliteApproval +
    0.17 * p.courts +
    0.15 * p.efficiency +
    (parliament >= 51 ? 3 : -7) -
    p.crisis * 4
  p.legitimacy = approach(p.legitimacy, mandate, 6, 3)
  const links = w.routes.filter((r) => (r.seller === id || r.buyer === id) && r.shipped > 0).length
  const envoy = ministers[p.cabinet.foreign].skill
  const diplomacy =
    0.3 * p.legitimacy +
    0.25 * p.freedoms +
    0.25 * envoy +
    0.2 * (100 - p.corruption) +
    Math.min(6, links * 2) +
    (w.science[id].joint ? 4 : 0) +
    (p.laws.exchange ? 8 : 0) -
    Math.min(20, w.science[id].controls.length * 3)
  p.standing = approach(p.standing, diplomacy, 6, 3)
  c.politics.stability = score(
    0.1 * stability +
      0.4 * p.legitimacy +
      0.3 * p.trust +
      0.2 * (100 - p.polarization) -
      4 * p.crisis
  )
}
