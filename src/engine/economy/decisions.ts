import type { CountryId } from '../../data/countries'
import type { Good } from '../../data/resources'
import type { GameCommand } from '../commands'
import type { World } from '../model'
import { monthIndex } from '../calendar'
import { GameError } from '../errors'
import type { Target, Ownership, Work } from './model'
import { plantLimit } from './scenario'
import { routeKey, tradable } from './trade'

export function projectBlock(world: World, target: Target, owner: Ownership, kind: Work) {
  const e = world.countries[world.player].economy
  const queue = e.projects.filter((p) => p.target === target)
  if (e.projects.length >= 6) return 'queue'
  if (target === 'infrastructure') {
    if (owner !== 'public' || kind !== 'build') return 'ownership'
    if (e.infrastructure + queue.length * 5 >= 100) return 'capacity'
  } else {
    const total = e.plants[target].public + e.plants[target].private
    if (kind === 'modernize' && owner !== 'public') return 'ownership'
    if (
      kind === 'modernize' &&
      e.plants[target].modernized + queue.filter((p) => p.kind === kind).length >= total
    )
      return 'capacity'
    if (
      kind === 'build' &&
      total + queue.filter((p) => p.kind === kind).length >= plantLimit(world.player, target)
    )
      return 'capacity'
  }
  return null
}
const matching = (world: World, partner: CountryId, good: Good) =>
  world.routes.findIndex(
    (r) => routeKey(r.seller, r.buyer, r.good) === routeKey(world.player, partner, good)
  )
export function tradeBlock(world: World, partner: CountryId, good: Good) {
  if (partner === world.player || !tradable.includes(good)) return 'partner'
  if (matching(world, partner, good) >= 0) return 'duplicate'
  if (world.routes.length >= 128) return 'routeLimit'
  return null
}
type Decision = Extract<GameCommand, { serial: number }>
export function decide(world: World, cmd: Decision) {
  if (!world.paused) throw new GameError('INVALID_COMMAND')
  if (cmd.serial !== world.decisionSerial) throw new GameError('STALE_TURN')
  const e = world.countries[world.player].economy
  switch (cmd.type) {
    case 'setPolicy':
      e.policy = cmd.policy
      break
    case 'orderWorks':
      if (projectBlock(world, cmd.target, cmd.owner, cmd.kind))
        throw new GameError('INVALID_COMMAND')
      e.projects.push({
        id: cmd.serial,
        firstTurn: monthIndex(world.date) + (world.date.day === 1 ? 1 : 2),
        target: cmd.target,
        owner: cmd.owner,
        kind: cmd.kind,
        missing: null,
        stages: 0,
        status: 'queued',
      })
      break
    case 'cancelWorks': {
      const index = e.projects.findIndex((p) => p.id === cmd.project)
      if (index < 0) throw new GameError('INVALID_COMMAND')
      e.projects.splice(index, 1)
      break
    }
    case 'signTrade': {
      if (tradeBlock(world, cmd.partner, cmd.good)) throw new GameError('INVALID_COMMAND')
      const importing = cmd.direction === 'import'
      world.routes.push({
        seller: importing ? cmd.partner : world.player,
        buyer: importing ? world.player : cmd.partner,
        good: cmd.good,
        quantity: cmd.quantity,
        shipped: 0,
        price: 0,
        constraint: 'new',
      })
      break
    }
    case 'endTrade': {
      const index = matching(world, cmd.partner, cmd.good)
      if (index < 0) throw new GameError('INVALID_COMMAND')
      world.routes.splice(index, 1)
      break
    }
  }
  world.decisionSerial++
}
