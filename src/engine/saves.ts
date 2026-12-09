import { z } from 'zod'
import { START_YEAR } from './calendar'
import { GameError } from './errors'
import { RULESET, worldSchema, worldShape, type World } from './model'

export const SAVE_VERSION = 2 as const
const current = z.strictObject({ version: z.literal(SAVE_VERSION), state: worldSchema })
// В первой редакции календарь хранился двумя числами. Остатки и журнал переносим точно.
const legacy = z.strictObject({
  version: z.literal(1),
  state: z
    .strictObject(worldShape)
    .omit({ turn: true })
    .extend({
      year: z.int().min(START_YEAR),
      month: z.int().min(1).max(12),
    }),
})

export function encodeSave(state: World) {
  return current.parse({ version: SAVE_VERSION, state })
}

export function decodeSave(raw: unknown): World {
  const header = z.object({ version: z.int() }).safeParse(raw)
  if (!header.success) throw new GameError('INVALID_SAVE')
  if (header.data.version > SAVE_VERSION) throw new GameError('FUTURE_SAVE')
  const identity = z.object({ state: z.object({ ruleset: z.string() }) }).safeParse(raw)
  if (!identity.success) throw new GameError('INVALID_SAVE')
  if (identity.data.state.ruleset !== RULESET) throw new GameError('UNKNOWN_RULESET')
  let candidate = raw
  if (header.data.version === 1) {
    const old = legacy.safeParse(raw)
    if (!old.success) throw new GameError('INVALID_SAVE')
    const { year, month, ...state } = old.data.state
    candidate = {
      version: SAVE_VERSION,
      state: { ...state, turn: (year - START_YEAR) * 12 + month - 1 },
    }
  }
  const decoded = current.safeParse(candidate)
  if (!decoded.success) throw new GameError('INVALID_SAVE')
  return decoded.data.state
}
