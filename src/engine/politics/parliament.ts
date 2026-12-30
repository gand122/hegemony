import {
  campaignGroups,
  institutions,
  parties,
  playerParty,
  platforms,
  budgetsByChoice,
  laws,
  type Party,
  type Programme,
} from '../../data/politics'
import { byKey } from '../../data/resources'
import { monthIndex } from '../calendar'
import type { World } from '../model'
import type { Domestic, Motion, PoliticalAction, PoliticalEvent } from './model'
import { bloc, members, score, seats } from './scenario'
import { cabinetAverage } from './links'

// Count months of actual distress, not just a lost vote. The same thresholds
// drive the political briefing and the automatic constitutional response.
export function crisisRisks(p: Domestic) {
  const majority = Math.min(51, institutions[p.system].bill)
  const indicators = [
    { key: 'trust', value: p.trust, limit: 36, high: false },
    { key: 'legitimacy', value: p.legitimacy, limit: 40, high: false },
    { key: 'polarization', value: p.polarization, limit: 75, high: true },
    { key: 'coalitionCount', value: seats(p, bloc(p)), limit: majority, high: false },
  ] as const
  return indicators.filter((x) => (x.high ? x.value >= x.limit : x.value < x.limit))
}

export function record(p: Domestic, event: PoliticalEvent) {
  p.events.push(event)
  if (p.events.length > 48) p.events.shift()
}
export function demand(p: Domestic, party: Party) {
  return platforms[party].priority.find((k) => !p.laws[k]) ?? laws.find((k) => !p.laws[k]) ?? null
}
export function actionCost(p: Domestic, a: PoliticalAction) {
  switch (a.kind) {
    case 'appoint':
      return p.system === 'technocratic' && a.candidate !== 'expert' ? 22 : 10
    case 'submit':
      return a.motion.type === 'constitution' ? 24 : a.motion.type === 'confidence' ? 15 : 8
    case 'campaign':
      return 10
    case 'negotiate':
      return institutions[p.system].bargain
    case 'invite':
      return 8
    case 'dismiss':
      return 4
    default:
      return 0
  }
}
export function campaignGain(p: Domestic, key: Programme) {
  const pair = campaignGroups[key]
  const approval = pair.reduce((n, g) => n + p.groups[g].approval, 0) / pair.length
  return Math.min(
    30 - p.momentum,
    Math.round(4 + (p.ruler === playerParty ? approval : 100 - approval) / 10)
  )
}
export function motionBlock(p: Domestic, m: Motion, turn: number) {
  const government = p.ruler === playerParty
  if (m.type === 'law' && p.laws[m.law] === m.enact) return 'current' as const
  if (m.type === 'constitution') {
    if (!government) return 'opposition' as const
    if (m.system === p.system) return 'current' as const
    if (p.legitimacy < 45) return 'legitimacy' as const
  }
  if (m.type === 'budget' && !government) return 'opposition' as const
  if (m.type === 'confidence' && p.transfers && turn - p.since < 3) return 'transition' as const
  if (m.type === 'early') {
    if (p.nextElection <= turn + 3) return 'soon' as const
    if (p.system === 'military' || p.system === 'authoritarian') return 'scheduled' as const
  }
  return null
}

export function actionBlock(w: World, action: PoliticalAction) {
  const p = w.domestic[w.player],
    turn = monthIndex(w.date),
    r = institutions[p.system]
  const government = p.ruler === playerParty
  if (actionCost(p, action) > p.capital) return 'capital' as const
  switch (action.kind) {
    case 'appoint':
      if (!government) return 'opposition' as const
      if (p.cabinet[action.portfolio] === action.candidate) return 'current' as const
      if (p.system === 'technocratic' && action.candidate === 'mediator' && p.legitimacy < 65)
        return 'qualification' as const
      break
    case 'negotiate':
      if (action.party === playerParty || action.party === p.ruler) return 'self' as const
      if (p.promise) return 'pledged' as const
      if (!demand(p, action.party)) return 'fulfilled' as const
      break
    case 'invite':
      if (
        action.party === playerParty ||
        action.party === p.ruler ||
        members(p).includes(action.party)
      )
        return 'member' as const
      if (!government && p.coalition.includes(action.party) && p.promise?.party !== action.party)
        return 'negotiate' as const
      if (members(p).length >= r.partners) return 'capacity' as const
      if (p.relations[action.party] < 55) return 'negotiate' as const
      break
    case 'dismiss':
      if (!members(p).includes(action.party)) return 'outside' as const
      break
    case 'campaign':
      if (p.momentum === 30) return 'max' as const
      if (p.lastCampaign !== null && turn - p.lastCampaign < 3) return 'recent' as const
      break
    case 'resign':
      if (!government) return 'opposition' as const
      break
    case 'withdraw':
      if (!p.pending) return 'empty' as const
      break
    case 'submit': {
      if (p.pending) return 'pending' as const
      const m = action.motion
      const why = motionBlock(p, m, turn)
      if (why) return why
      if (m.type === 'budget') {
        const a = budgetsByChoice[m.choice],
          b = w.countries[w.player].economy.policy
        if (a.industryShare === b.industryShare && a.infrastructureShare === b.infrastructureShare)
          return 'current' as const
      }
      break
    }
  }
  return null
}
export function threshold(p: Domestic, m: Motion) {
  const r = institutions[p.system]
  if (m.type === 'confidence') return r.removal
  if (m.type === 'constitution') return Math.max(67, r.removal)
  if (m.type === 'early') return 60
  if (m.type === 'law') {
    if (m.law === 'liberty' && (p.system === 'authoritarian' || p.system === 'military')) return 65
    if (m.law === 'reserve' && p.system === 'democratic') return 60
    if (m.law === 'audit' && !m.enact) return 55 + Math.floor(p.courts / 10)
  }
  return r.bill
}
// One computed division for the preview and the actual vote. Confidence is always
// counted as votes to replace the government, including a cabinet-initiated test.
export function division(p: Domestic, m: Motion, sponsor: Party = playerParty) {
  const government = p.ruler === playerParty
  const floor = threshold(p, m)
  const negotiating = cabinetAverage(p, 'negotiation')
  const support = byKey(parties, (k) => {
    const n = p.seats[k]
    const own = k === sponsor
    const coalition = bloc(p).includes(k)
    const partner = sponsor === p.ruler ? coalition : p.allies.includes(k)
    const bargain = sponsor === playerParty && p.promise?.party === k
    if (m.type === 'confidence') {
      if (k === p.ruler) return 0
      if (!government && (own || partner || bargain)) return n
      const anger = Math.max(0, 55 - p.trust) + Math.max(0, 50 - p.legitimacy) + p.crisis * 9
      const loyalty = coalition ? (government ? p.relations[k] : 64) : 0
      return Math.round(
        (n *
          score(
            (coalition ? 8 : 80) + anger - loyalty * 0.65 + (government ? -p.momentum : p.momentum)
          )) /
          100
      )
    }
    if (own || bargain) return n
    let backing = partner ? 76 : !government && coalition ? 2 : 6
    backing += negotiating + (p.relations[k] - 40) * 0.45
    if (m.type === 'law') {
      const a = platforms[k]
      const direction = m.enact ? 1 : -1
      if (a.priority.includes(m.law)) backing += direction * 37
      if (a.opposed === m.law) backing -= direction * 52
    } else if (m.type === 'budget') {
      if (
        (k === 'labour' && m.choice === 'services') ||
        (k === 'market' && m.choice === 'capital') ||
        (k === 'national' && m.choice === 'transport')
      )
        backing += 35
      else if (!partner) backing -= 12
    } else if (m.type === 'early') backing += coalition ? p.trust - 60 : 55 - p.trust
    else if (m.type === 'constitution') backing += (p.legitimacy - 60) / 2 - 12
    return Math.round((n * score(backing)) / 100)
  })
  const votes = parties.reduce((n, k) => n + support[k], 0)
  return { votes, threshold: floor, passed: votes >= floor, support }
}
export const mandateSeats = (n: number) => Math.max(17, Math.min(83, n))
export function electionOutlook(p: Domestic, turn: number) {
  const model = institutions[p.system]
  const fatigue = Math.min(24, Math.floor((turn - p.since) / 9))
  const activity = p.ruler === playerParty ? p.momentum * 0.48 : -p.momentum * 0.88
  const strength =
    0.48 * p.trust + 0.28 * p.legitimacy + 0.14 * p.efficiency + 0.1 * (100 - p.polarization)
  const partners = (seats(p, bloc(p)) - 50) / 6
  const cabinet = score(strength + model.bias + partners + activity - fatigue - 4 * p.crisis)
  return { cabinet, fatigue, activity: Math.round(activity), bias: model.bias }
}
