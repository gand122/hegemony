import {
  institutions,
  playerParty,
  budgetsByChoice,
  parties,
  platforms,
  type Party,
} from '../../data/politics'
import type { CountryId } from '../../data/countries'
import type { World } from '../model'
import { monthIndex } from '../calendar'
import { GameError } from '../errors'
import type { Domestic, Motion, PoliticalAction } from './model'
import { actionBlock, actionCost, campaignGain, demand, division, record } from './parliament'
import { members, score } from './scenario'
import { succession } from './leadership'

function relation(p: Domestic, party: Party, delta: number) {
  if (party !== playerParty) p.relations[party] = score(p.relations[party] + delta)
}

export function politicsDecision(w: World, a: PoliticalAction) {
  if (actionBlock(w, a)) throw new GameError('INVALID_COMMAND')
  const p = w.domestic[w.player],
    turn = monthIndex(w.date)
  p.capital -= actionCost(p, a)
  switch (a.kind) {
    case 'appoint':
      p.cabinet[a.portfolio] = a.candidate
      p.efficiency = score(p.efficiency - 2)
      record(p, { turn, type: 'appointment', portfolio: a.portfolio, candidate: a.candidate })
      break
    case 'negotiate': {
      const law = demand(p, a.party)!
      p.promise = { party: a.party, law, due: turn + 6 }
      p.relations[a.party] = Math.max(58, score(p.relations[a.party] + 24))
      record(p, { turn, type: 'agreement', party: a.party })
      break
    }
    case 'invite':
      if (p.ruler !== playerParty) p.coalition = p.coalition.filter((k) => k !== a.party)
      members(p).push(a.party)
      record(p, { turn, type: 'alliance', party: a.party })
      break
    case 'dismiss': {
      const group = members(p)
      group.splice(group.indexOf(a.party), 1)
      relation(p, a.party, -18)
      record(p, { turn, type: 'departure', party: a.party })
      break
    }
    case 'submit':
      p.pending = { motion: a.motion, due: turn + 1 }
      break
    case 'withdraw':
      p.pending = null
      record(p, { turn, type: 'withdrawn' })
      break
    case 'campaign': {
      const gain = campaignGain(p, a.programme)
      p.momentum += gain
      p.lastCampaign = turn
      record(p, { type: 'campaign', turn, gain, programme: a.programme })
      break
    }
    case 'resign':
      succession(w, w.player, turn, true)
      break
  }
}

export function resolveVote(
  w: World,
  id: CountryId,
  turn: number,
  m: Motion,
  sponsor: Party = playerParty
) {
  const p = w.domestic[id]
  const { votes, threshold, passed } = division(p, m, sponsor)
  p.pending = null
  record(p, { type: 'division', turn, motion: m, votes, threshold, passed })
  if (m.type === 'confidence') {
    if (passed) succession(w, id, turn)
    else {
      p.legitimacy = score(p.legitimacy + 3)
      if (p.ruler !== playerParty) p.momentum = Math.max(0, p.momentum - 5)
    }
    return
  }
  if (!passed) {
    if (p.ruler === sponsor) p.legitimacy = score(p.legitimacy - 3)
    else p.momentum = Math.max(0, p.momentum - 3)
    return
  }
  if (m.type === 'law') {
    p.laws[m.law] = m.enact
    for (const k of parties) {
      const delta = platforms[k].priority.includes(m.law)
        ? 7
        : platforms[k].opposed === m.law
          ? -14
          : 0
      relation(p, k, m.enact ? delta : -delta)
    }
  } else if (m.type === 'budget') {
    Object.assign(w.countries[id].economy.policy, budgetsByChoice[m.choice])
  } else if (m.type === 'constitution') {
    p.system = m.system
    const next = institutions[p.system]
    p.nextElection = Math.min(p.nextElection, turn + next.term)
    for (const party of p.coalition.splice(next.partners))
      record(p, { turn, type: 'departure', party })
    p.polarization = score(p.polarization + 9)
    p.legitimacy = score(p.legitimacy - 5)
  } else if (m.type === 'early') p.nextElection = Math.min(p.nextElection, turn + 2)
}
export function promises(p: Domestic, turn: number) {
  const pact = p.promise
  if (!pact) return 0
  const kept = p.laws[pact.law]
  if (turn < pact.due && !kept) return 0
  record(p, { turn, type: kept ? 'promiseKept' : 'promiseBroken', party: pact.party })
  p.promise = null
  relation(p, pact.party, kept ? 12 : -48)
  const impact = kept ? 4 : -9
  if (p.ruler === playerParty) p.legitimacy = score(p.legitimacy + impact)
  else p.momentum = Math.max(0, Math.min(30, p.momentum + impact))
  if (!kept && members(p).includes(pact.party)) {
    const group = members(p)
    group.splice(group.indexOf(pact.party), 1)
    record(p, { turn, type: 'defection', party: pact.party })
  }
  return p.ruler === playerParty ? impact : 0
}
