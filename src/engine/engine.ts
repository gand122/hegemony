import { elapsedDays, monthIndex } from './calendar'
import { commandSchema } from './commands'
import { GameError } from './errors'
import { worldSchema, type WorldState } from './model'
import { decodeSave } from './saves'
import { initialWorld } from './scenario'
import { decide } from './economy/decisions'
import { reflect } from './government/tutorial'
import { applyDay } from './tick'

export function execute(previous: unknown, input: unknown): WorldState {
  const cmd = commandSchema.safeParse(input)
  if (!cmd.success) throw new GameError('INVALID_COMMAND')
  const command = cmd.data
  if (command.type === 'restore') return decodeSave(command.save)
  if (command.type === 'start')
    return worldSchema.parse(initialWorld(command.seed, command.player, undefined, command.system))
  if (previous == null) throw new GameError('NO_CAMPAIGN')
  // Zod возвращает отдельный снимок. Ошибка в любой фазе оставляет исходный мир целым.
  const parsed = worldSchema.safeParse(previous)
  if (!parsed.success) throw new GameError('INVALID_STATE')
  const world = parsed.data
  switch (command.type) {
    case 'politics':
    case 'science':
    case 'lesson':
    case 'resolve':
    case 'strategy':
    case 'management':
    case 'delegate':
    case 'setPolicy':
    case 'orderWorks':
    case 'cancelWorks':
    case 'signTrade':
    case 'endTrade':
      decide(world, command)
      break
    case 'setSpeed':
      world.speed = command.speed
      break
    case 'setPaused':
      world.paused = command.paused
      break
    case 'stepDay':
    case 'tick':
      if (command.expectedDay !== elapsedDays(world.date)) throw new GameError('STALE_TURN')
      if (world.paused !== (command.type === 'stepDay')) throw new GameError('INVALID_COMMAND')
      applyDay(world)
      break
    case 'advance':
      if (command.expectedTurn !== monthIndex(world.date)) throw new GameError('STALE_TURN')
      if (!world.paused) throw new GameError('INVALID_COMMAND')
      do {
        applyDay(world)
      } while (world.date.day !== 1)
  }
  reflect(world, command)
  return worldSchema.parse(world)
}

export type { CountryState, WorldState } from './model'
export type { GameDate } from './calendar'
export type { GameCommand } from './commands'
export type { GameEvent } from './events'
