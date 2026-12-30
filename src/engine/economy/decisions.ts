import type { CountryId } from '../../data/countries'
import type { Good } from '../../data/resources'
import type { GameCommand } from '../commands'
import type { World } from '../model'
import { GameError } from '../errors'
import { routeKey, tradable } from './trade'
import { commission } from './works'
export { projectBlock } from './works'
import { lesson } from '../government/tutorial'
import { scienceDecision } from '../science/commands'
import { restricted } from '../science/rules'
import { inOffice } from '../politics/scenario'
import { politicsDecision } from '../politics/commands'
import { govern } from './minister'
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
  if (cmd.type !== 'politics' && !inOffice(world)) throw new GameError('INVALID_COMMAND')
  const e = world.countries[world.player].economy
  switch (cmd.type) {
    case 'politics':
      politicsDecision(world, cmd.action)
      break
    case 'science':
      scienceDecision(world, cmd.action)
      break
    case 'setPolicy':
      e.policy = cmd.policy
      break
    case 'orderWorks':
      commission(world, cmd)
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
      if (
        restricted(
          world,
          importing ? cmd.partner : world.player,
          importing ? world.player : cmd.partner,
          cmd.good
        )
      )
        throw new GameError('INVALID_COMMAND')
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
    case 'lesson':
      lesson(world, cmd.action)
      break
    default:
      govern(world, cmd)
  }
  world.decisionSerial++
}
