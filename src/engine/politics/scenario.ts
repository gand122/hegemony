import { countries, countryIds, profile, type CountryId } from '../../data/countries'
import {
  groups,
  parties,
  laws,
  portfolios,
  playerParty,
  institutions,
  starts,
  type Party,
  type System,
} from '../../data/politics'
import { byKey } from '../../data/resources'
import type { World } from '../model'
import type { Domestic } from './model'

export const score = (n: number) => Math.round(Math.max(0, Math.min(100, n)))
export const inOffice = (w: World) => w.domestic[w.player].ruler === playerParty
export function bloc(p: Domestic) {
  return [p.ruler, ...p.coalition]
}
export function members(p: Domestic) {
  return p.ruler === playerParty ? p.coalition : p.allies
}
export function seats(p: Domestic, ids: Party[]) {
  return ids.reduce((n, id) => n + p.seats[id], 0)
}

// Largest remainders with a fixed key order. Preserve the exact number of people or seats.
export function distribute<K extends string>(
  keys: readonly K[],
  weights: Record<K, number>,
  total: number
) {
  const sum = keys.reduce((n, k) => n + weights[k], 0)
  const scaled = byKey(keys, (k) => total * (weights[k] / sum))
  const result = byKey(keys, (k) => Math.floor(scaled[k]))
  const rest = total - keys.reduce((n, k) => n + result[k], 0)
  const ranked = [...keys].sort((a, b) => scaled[b] - result[b] - (scaled[a] - result[a]))
  for (const k of ranked.slice(0, rest)) result[k]++
  return result
}
function shares(id: CountryId) {
  const raw = profile(id)
  const retired = Math.round((raw?.medianAge ?? 36) * 0.46)
  const workers = Math.round(14 + (raw?.manufacturing.value ?? 16) * 0.41)
  const specialists = Math.round(6 + countries[id].technologyPotential / 10)
  const rural = Math.round(4 + (100 - (raw?.scores.scale ?? 46)) / 10)
  // Disjoint household groups. Elite constituencies have little headcount but large institutional weight.
  return {
    workers,
    services: 100 - retired - workers - specialists - rural - 10,
    rural,
    specialists,
    retired,
    business: 8,
    industry: 1,
    finance: 1,
  }
}
const proportions = byKey(countryIds, shares)
export function groupSizes(id: CountryId, population: number) {
  return distribute(groups, proportions[id], population)
}
export function influence(id: CountryId, p: Domestic) {
  const weight = proportions[id]
  const constituency = p.parliamentaryPower / 100
  return distribute(
    groups,
    {
      workers: weight.workers * (0.6 + constituency),
      services: weight.services * (0.5 + constituency),
      rural: weight.rural + (p.system === 'military' ? 6 : 0),
      specialists: weight.specialists + (p.system === 'technocratic' ? 12 : 0),
      retired: weight.retired,
      business: 12,
      industry: 10 + p.corruption / 6 + (p.system === 'military' ? 7 : 0),
      finance: 6 + p.corruption / 6,
    },
    100
  )
}
export function trust(
  id: CountryId,
  groupsState: Domestic['groups'],
  field: 'approval' | 'before' = 'approval'
) {
  return score(
    groups.reduce((sum, key) => sum + proportions[id][key] * groupsState[key][field], 0) / 100
  )
}
export function opening(id: CountryId, system: System = starts[id].system) {
  const raw = profile(id),
    c = countries[id]
  const rule = institutions[system]
  const stress =
    Math.max(0, (raw?.inflation ?? 5) - 3) * 0.45 + Math.max(0, -(raw?.balance ?? -4) - 3)
  const initialTrust = score(30 + c.stability * 0.47 - Math.min(21, stress))
  const capacity = score(0.52 * c.stability + 0.32 * c.technologyPotential + 12)
  const efficiency = score(capacity + rule.administration)
  const coalition = score(53 + (c.stability - 60) / 4 + rule.bias - Math.min(8, stress / 2))
  const factors = {
    institutions: score(0.6 * initialTrust + 0.4 * efficiency),
    parliament: score((coalition - 40) * 3.3),
    budget: score(
      55 +
        4 * (c.initialTreasury / c.monthlyExpenses) -
        0.25 * (raw?.debtRatio ?? 50) -
        3 * Math.max(0, -(raw?.balance ?? -4) - 4)
    ),
    prices: score(90 - Math.min(90, 4 * (raw?.inflation ?? 5))),
    supplies: score(0.6 * (raw?.scores.energy ?? 50) + 0.4 * (raw?.scores.spread ?? 60)),
    production: score(
      0.45 * (raw?.scores.manufacturing ?? 45) +
        0.25 * (raw?.scores.scale ?? 48) +
        0.3 * c.technologyPotential
    ),
  }
  const resilience = score(
    (factors.institutions * 2 +
      factors.parliament +
      factors.budget +
      factors.prices +
      factors.supplies +
      factors.production) /
      7
  )
  const level =
    resilience >= 68 ? 'easy' : resilience >= 60 ? 'normal' : resilience >= 51 ? 'hard' : 'severe'
  return { level, resilience, factors, initialTrust, coalition, efficiency } as const
}
export function createPolitics(id: CountryId, turn: number, system: System): Domestic {
  const c = countries[id]
  const base = opening(id, system)
  const rule = institutions[system]
  const partner = starts[id].partner
  const other = parties.filter((k) => k !== partner && k !== playerParty)
  const seats = byKey(parties, () => 0)
  const weights = byKey(parties, (k) =>
    k === 'labour' ? 22 : k === 'market' ? 18 : k === 'rights' ? 14 : 12
  )
  Object.assign(seats, distribute(other, weights, 100 - base.coalition))
  seats[partner] = 15
  seats[playerParty] = base.coalition - seats[partner]
  const opinions = byKey(groups, () => ({
    approval: base.initialTrust,
    before: base.initialTrust,
    reason: 'services' as const,
  }))
  const freedoms = rule.freedoms
  const parliamentaryPower = score((70 - rule.bill + freedoms) * 0.84)
  return {
    system,
    ruler: playerParty,
    coalition: [partner],
    allies: [],
    seats,
    relations: byKey(parties, (k) =>
      k === playerParty ? 100 : k === partner ? 73 : k === 'national' ? 35 : 43
    ),
    cabinet: byKey(portfolios, () => 'manager' as const),
    laws: byKey(laws, () => false),
    groups: opinions,
    trust: base.initialTrust,
    previousTrust: base.initialTrust,
    legitimacy: score(0.5 * c.stability + 0.5 * base.initialTrust + 3),
    polarization: score(83 - 0.65 * c.stability + (100 - freedoms) * 0.1),
    corruption: score(74 - base.efficiency * 0.58 + (50 - freedoms) * 0.16),
    freedoms,
    efficiency: base.efficiency,
    parliamentaryPower,
    courts: score((base.efficiency + freedoms) / 2),
    standing: score(
      28 + c.stability * 0.3 + freedoms * 0.15 + (profile(id)?.memberships.length ?? 2) * 2
    ),
    capital: 60,
    momentum: 0,
    lastCampaign: null,
    crisis: 0,
    stressMonths: 0,
    since: turn,
    nextElection: turn + rule.term,
    elections: 0,
    transfers: 0,
    migration: 0,
    pending: null,
    promise: null,
    lastBallot: null,
    events: [],
    history: [],
  }
}
export function newPolitics(player: CountryId, turn: number, system?: System) {
  return byKey(countryIds, (id) =>
    createPolitics(id, turn, id === player && system ? system : starts[id].system)
  )
}
