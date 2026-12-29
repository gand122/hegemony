import { countries, countryIds, type CountryId } from '../../data/countries'
import { groups, playerParty, platforms } from '../../data/politics'
import type { World } from '../model'
import { score, trust, members } from './scenario'
import { record, crisisRisks } from './parliament'
import { election, succession } from './leadership'
import { promises, resolveVote } from './commands'
import { approach, opinionDrivers, updateInstitutions } from './society'
import type { Factor } from './model'

function opinion(w: World, id: CountryId, turn: number, pledge: number) {
  const p = w.domestic[id],
    drivers = opinionDrivers(w, id, turn, pledge)
  p.previousTrust = p.trust
  for (const g of groups) {
    const entry = p.groups[g]
    const items = Object.entries(drivers[g]) as [Factor, number][]
    const baseline = 50 + countries[id].stability * 0.22
    const target = baseline + items.reduce((sum, [, n]) => sum + n, 0)
    entry.before = entry.approval
    entry.approval = approach(entry.before, target, 5, 6)
    const sign = Math.sign(entry.approval - entry.before)
    const strongest = items
      .filter(([, n]) => Math.sign(n) === sign)
      .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0]
    entry.reason = sign && strongest && Math.abs(strongest[1]) >= 1 ? strongest[0] : 'normalization'
  }
  p.trust = trust(id, p.groups)
}
function checkCrisis(w: World, id: CountryId, turn: number, confidenceHeld: boolean) {
  const p = w.domestic[id]
  if (p.transfers > 0 && turn - p.since < 12) return
  const fragile = crisisRisks(p).length > 0
  if (!fragile) {
    if (p.crisis) record(p, { type: 'recovery', turn })
    p.crisis = 0
    p.stressMonths = 0
    return
  }
  p.stressMonths = Math.min(3, p.stressMonths + 1)
  if (p.stressMonths < 3) return
  if (!p.crisis) {
    p.crisis = 1
    record(p, { type: 'crisis', turn })
    return
  }
  if (p.crisis < 3) {
    p.crisis++
    return
  }
  const transfers = p.transfers
  if (!confidenceHeld) resolveVote(w, id, turn, { type: 'confidence' })
  if (p.transfers === transfers) {
    // A failed removal motion cannot prop up a deeply discredited cabinet forever.
    if (p.legitimacy < 34 || p.trust < 28) succession(w, id, turn, true)
    else {
      p.stressMonths = 0
      p.crisis = 0
      p.nextElection = Math.min(turn + 6, p.nextElection)
    }
  }
}
function independentGovernment(w: World, id: CountryId, turn: number) {
  const p = w.domestic[id]
  // Opposition leaves executive decisions to a caretaker AI, just as abroad.
  if (id === w.player && p.ruler === playerParty) return
  if ((turn - p.since) % 12 !== 0) return
  const policy = w.countries[id].economy.policy
  const e = w.countries[id].economy
  if (e.treasury < countries[id].monthlyExpenses && e.debt > (e.bondBase ?? 0)) {
    policy.incomeTax = Math.min(30, policy.incomeTax + 1)
    policy.businessTax = Math.min(32, policy.businessTax + 2)
    policy.spending = Math.max(90, policy.spending - 3)
  } else if (p.trust < 47) policy.spending = Math.min(110, policy.spending + 2)
  const priorities = platforms[p.ruler].priority
  const law = priorities.find((k) => !p.laws[k])
  if (law) resolveVote(w, id, turn, { type: 'law', law, enact: true }, p.ruler)
}
export function settlePolitics(w: World, turn: number) {
  for (const id of countryIds) {
    const p = w.domestic[id]
    const before = p.transfers
    const scheduled = p.pending
    if (scheduled) resolveVote(w, id, turn, scheduled.motion)
    else independentGovernment(w, id, turn)
    const pledge = promises(p, turn)
    opinion(w, id, turn, pledge)
    updateInstitutions(w, id)
    p.capital = score(p.capital + 3 + Math.floor(p.legitimacy / 40))
    if (turn % 6 === 0 && p.momentum) p.momentum--
    for (const k of [...members(p)]) {
      if (p.relations[k] < 30) {
        const group = members(p)
        group.splice(group.indexOf(k), 1)
        record(p, { type: 'defection', party: k, turn })
      }
    }
    if (p.nextElection <= turn) election(w, id, turn)
    else if (p.transfers === before)
      checkCrisis(w, id, turn, scheduled?.motion.type === 'confidence')
    p.history.push({ turn, trust: p.trust, legitimacy: p.legitimacy, polarization: p.polarization })
    if (p.history.length > (id === w.player ? 36 : 1)) p.history.shift()
    if (id !== w.player && p.events.length > 6) p.events = p.events.slice(-6)
  }
}
