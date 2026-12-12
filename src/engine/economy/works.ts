import type { World } from '../model'
import type { Target, Ownership, Work } from './model'
import { plantLimit } from './scenario'
import { monthIndex } from '../calendar'
import { GameError } from '../errors'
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

export function commission(world: World, cmd: { target: Target; owner: Ownership; kind: Work }) {
  const e = world.countries[world.player].economy
  if (projectBlock(world, cmd.target, cmd.owner, cmd.kind)) throw new GameError('INVALID_COMMAND')
  e.projects.push({
    id: world.decisionSerial,
    firstTurn: monthIndex(world.date) + (world.date.day === 1 ? 1 : 2),
    target: cmd.target,
    owner: cmd.owner,
    kind: cmd.kind,
    missing: null,
    stages: 0,
    status: 'queued',
  })
}
