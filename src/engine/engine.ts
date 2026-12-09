import { countries, countryIds, type CountryId } from '../data/countries'
import { commandSchema } from './commands'
import { GameError } from './errors'
import { HISTORY_LIMIT, RULESET, worldSchema, type World } from './model'
import { decodeSave } from './saves'
import { settleMonth } from './treasury'

export function execute(previous: unknown, input: unknown): World {
  const cmd = commandSchema.safeParse(input)
  if (!cmd.success) throw new GameError('INVALID_COMMAND')
  const command = cmd.data
  if (command.type === 'restore') return decodeSave(command.save)
  if (command.type === 'start') {
    const treasury = Object.fromEntries(countryIds.map((id) => [id, countries[id].initialTreasury]))
    return worldSchema.parse({
      ruleset: RULESET,
      seed: command.seed,
      player: command.player,
      turn: 0,
      treasury,
      reports: [],
    })
  }
  if (previous == null) throw new GameError('NO_CAMPAIGN')
  const parsed = worldSchema.safeParse(previous)
  if (!parsed.success) throw new GameError('INVALID_STATE')
  const before = parsed.data
  if (command.expectedTurn !== before.turn) throw new GameError('STALE_TURN')
  const turn = before.turn + 1
  const treasury: Record<CountryId, number> = { ...before.treasury }
  let reports = before.reports
  for (const id of countryIds) {
    const report = settleMonth(before.seed, turn, id, treasury[id])
    treasury[id] = report.closing
    if (id === before.player) reports = [...reports, report].slice(-HISTORY_LIMIT)
  }
  return worldSchema.parse({ ...before, turn, treasury, reports })
}
