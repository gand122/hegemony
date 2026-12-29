import { countryIds, type CountryId } from '../../data/countries'
import { institutions, playerParty } from '../../data/politics'
import { monthIndex } from '../calendar'
import type { World } from '../model'
import type { Domestic } from './model'
import { trust } from './scenario'
import { ballotVariation } from './leadership'
import { mandateSeats, motionBlock } from './parliament'

function cabinetValid(p: Domestic, turn: number, start: number) {
  const model = institutions[p.system]
  const factions = [p.ruler, ...p.allies, ...p.coalition]
  const accession = p.events.filter((e) => e.type === 'accession').at(-1)
  if (p.transfers === 0 && (p.ruler !== playerParty || p.since !== start || accession)) return false
  // A monthly vote and election can both change the cabinet. A player can
  // also resign once between settlements, including on the opening day.
  if (p.transfers > 1 + 3 * (turn - start)) return false
  if (!p.elections && Object.values(p.seats).some((n) => n === 0)) return false
  // The last transfer may be older than the bounded journal.
  if (
    accession &&
    'party' in accession &&
    (accession.party !== p.ruler || accession.turn !== p.since)
  )
    return false
  return (
    new Set(factions).size === factions.length &&
    !p.coalition.includes(playerParty) &&
    !p.allies.includes(playerParty) &&
    p.coalition.length <= model.partners &&
    p.allies.length <= model.partners &&
    (p.ruler !== playerParty || p.allies.length === 0) &&
    p.relations[playerParty] === 100 &&
    p.seats[p.ruler] > 0 &&
    p.seats[playerParty] > 0 &&
    p.since <= turn &&
    p.since >= start &&
    p.nextElection > turn &&
    p.nextElection <= turn + model.term &&
    Boolean(p.crisis) === (p.stressMonths === 3)
  )
}

function agendaValid(p: Domestic, turn: number, start: number, player: boolean) {
  const { promise, pending, lastCampaign } = p
  if (!player && (promise || pending || lastCampaign !== null || p.momentum)) return false
  // Only an opposition party can earn programme support from a pledge alone.
  if (p.momentum > 0 && lastCampaign === null && (p.ruler === playerParty || p.since === turn))
    return false
  if (lastCampaign !== null && (lastCampaign > turn || lastCampaign < start)) return false
  if (pending && (pending.due !== turn + 1 || motionBlock(p, pending.motion, turn))) return false
  return (
    !promise ||
    (promise.due > turn &&
      promise.due >= start + 6 &&
      promise.due <= turn + 6 &&
      promise.party !== playerParty &&
      promise.party !== p.ruler &&
      !p.laws[promise.law])
  )
}

function historyValid(p: Domestic, id: CountryId, w: World, turn: number) {
  const start = w.politicalStartTurn
  const result = p.lastBallot
  if ((p.elections === 0) !== (result === null) || p.elections > turn - start) return false
  if (
    result &&
    (result.turn > turn ||
      result.turn <= start ||
      (result.turn > p.since && result.winner !== p.ruler) ||
      result.variation !== ballotVariation(w.seed, id, result.turn) ||
      result.mandate !== mandateSeats(result.score + result.variation) ||
      (result.winner === result.ruler) !== result.mandate >= 51)
  )
    return false
  if (
    p.events.some(
      (event, i) =>
        event.turn > turn ||
        event.turn < (p.events[i - 1]?.turn ?? start) ||
        (event.type === 'division' && event.passed !== event.votes >= event.threshold)
    )
  )
    return false
  return (
    p.history.length === Math.min(turn - start, id === w.player ? 36 : 1) &&
    p.history.every((h, i) => h.turn === turn - p.history.length + 1 + i) &&
    (!p.history.length || p.history.at(-1)?.trust === p.trust) &&
    (p.history.length < 2 || p.history.at(-2)?.trust === p.previousTrust)
  )
}

export function politicalIntegrity(w: World) {
  const turn = monthIndex(w.date),
    start = w.politicalStartTurn
  if (start > turn || start < w.economicStartTurn) return false
  let migration = 0
  for (const id of countryIds) {
    const p = w.domestic[id]
    if (id === w.player && p.ruler !== playerParty && w.government.economy.mode !== 'full')
      return false
    if (
      !cabinetValid(p, turn, start) ||
      !agendaValid(p, turn, start, id === w.player) ||
      !historyValid(p, id, w, turn)
    )
      return false
    if (p.trust !== trust(id, p.groups) || p.previousTrust !== trust(id, p.groups, 'before'))
      return false
    if (Math.abs(p.migration) > Math.ceil(w.countries[id].population * 0.003)) return false
    migration += p.migration
  }
  return migration === 0
}
