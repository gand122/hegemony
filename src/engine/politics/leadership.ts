import seedrandom from 'seedrandom'
import type { CountryId } from '../../data/countries'
import {
  parties,
  playerParty,
  portfolios,
  institutions,
  platforms,
  type Party,
} from '../../data/politics'
import { byKey } from '../../data/resources'
import { strategies } from '../../data/strategies'
import type { World } from '../model'
import { bloc, distribute, score, influence } from './scenario'
import type { Domestic } from './model'
import { record, electionOutlook, mandateSeats } from './parliament'

function leadChallenger(p: Domestic): Party {
  if (p.ruler !== playerParty) return playerParty
  return parties.filter((k) => !bloc(p).includes(k)).sort((a, b) => p.seats[b] - p.seats[a])[0]!
}
// The successor inherits state assets, legal obligations, contracts and works.
// A returning party must honour pledges it made to secure a majority.
export function replaceGovernment(
  w: World,
  id: CountryId,
  turn: number,
  successor: Party,
  partners: Party[],
  resetTerm: boolean
) {
  const p = w.domestic[id]
  const previous = p.ruler
  if (successor === previous) return
  record(p, { turn, type: 'defeat', party: previous })
  p.ruler = successor
  p.coalition = partners
    .filter((k) => k !== successor && k !== playerParty)
    .slice(0, institutions[p.system].partners)
  p.allies = []
  if (successor !== playerParty) p.promise = null
  p.pending = null
  p.since = turn
  p.crisis = 0
  p.stressMonths = 0
  p.momentum = 0
  p.transfers++
  p.capital = 50
  p.lastCampaign = null
  p.legitimacy = score(40 + p.trust * 0.32)
  p.cabinet = byKey(portfolios, (k) =>
    k === 'justice' ? 'expert' : k === 'society' ? 'mediator' : 'manager'
  )
  if (resetTerm) p.nextElection = turn + institutions[p.system].term
  record(p, { turn, type: 'accession', party: successor })
  const course =
    successor === 'labour'
      ? 'welfare'
      : successor === 'market'
        ? 'industry'
        : successor === 'rights'
          ? 'technology'
          : 'balanced'
  if (successor !== playerParty || id !== w.player) {
    const policy = w.countries[id].economy.policy
    Object.assign(policy, strategies[course].allocation)
    policy.incomeTax = successor === 'labour' ? 23 : 20
    policy.businessTax = successor === 'market' ? 17 : 22
  }
  if (id === w.player) {
    const m = w.government.economy
    m.strategy = course
    m.ratified = successor !== playerParty
    m.mode = successor === playerParty ? 'partial' : 'full'
    m.limit = 500
    m.nextInvestment = turn + 1
    m.skip = []
  }
}
export function succession(w: World, id: CountryId, turn: number, voluntary = false) {
  const p = w.domestic[id],
    successor = leadChallenger(p)
  const options = parties
    .filter((k) => k !== successor && k !== p.ruler)
    .sort((a, b) => p.seats[b] - p.seats[a])
  const partners = successor === playerParty ? [...p.allies] : []
  for (const k of options) {
    if (partners.reduce((sum, key) => sum + p.seats[key], p.seats[successor]) >= 51) break
    if (!partners.includes(k)) partners.push(k)
  }
  if (voluntary) record(p, { type: 'resignation', turn, party: p.ruler })
  // No strategic reset of the regular electoral calendar by resignation.
  replaceGovernment(w, id, turn, successor, partners, false)
}
export function ballotVariation(seed: string, id: CountryId, turn: number) {
  return Math.floor(seedrandom(JSON.stringify(['ballot-1', seed, id, turn]))() * 7) - 3
}

export function election(w: World, id: CountryId, turn: number) {
  const p = w.domestic[id],
    r = institutions[p.system],
    ruler = p.ruler,
    government = bloc(p)
  const opposition = parties.filter((k) => !government.includes(k))
  const challenger = leadChallenger(p)
  const { cabinet } = electionOutlook(p, turn)
  const variation = ballotVariation(w.seed, id, turn)
  const mandate = mandateSeats(cabinet + variation)
  const power = influence(id, p)
  // Interest groups split the bloc's seats by affinity. The mandate determines
  // which bloc can form a government. Every seat remains accounted for.
  const weights = byKey(parties, (k) => {
    const base = platforms[k].base.reduce(
      (total, g) =>
        total +
        (power[g] * (government.includes(k) ? p.groups[g].approval : 100 - p.groups[g].approval)) /
          100,
      0
    )
    return (
      7 +
      base +
      (k === ruler || k === challenger ? 30 : 0) +
      (k === playerParty ? p.momentum / 2 : 0)
    )
  })
  const oldSeats = p.seats
  p.seats = {
    ...oldSeats,
    ...distribute(government, weights, mandate),
    ...distribute(opposition, weights, 100 - mandate),
  }
  const winner = mandate >= 51 ? ruler : challenger
  p.elections++
  p.nextElection = turn + r.term
  p.lastBallot = { turn, ruler, winner, oldSeats, mandate, variation, score: cabinet }
  record(p, { type: 'election', turn, party: winner, previous: ruler, mandate })
  if (winner !== ruler) {
    const partners = [
      ...new Set([
        ...p.allies,
        ...opposition.filter((k) => k !== winner).sort((a, b) => p.seats[b] - p.seats[a]),
      ]),
    ]
    replaceGovernment(w, id, turn, winner, partners, true)
  } else {
    p.legitimacy = score(p.legitimacy + 5)
    p.momentum = 0
    p.stressMonths = 0
    if (p.crisis) record(p, { type: 'recovery', turn })
    p.crisis = 0
  }
}
