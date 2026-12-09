import { z } from 'zod'
import { amount, originalCountryIds } from '../data/countries'
import { START_YEAR, calendarAt, monthIndex } from './calendar'
import { GameError } from './errors'
import {
  HISTORY_LIMIT,
  RULESET,
  ledgerMatches,
  reportSchema,
  seedSchema,
  worldSchema,
  type WorldState,
} from './model'
import { initialWorld } from './scenario'

export const SAVE_VERSION = 3 as const
const current = z.strictObject({ version: z.literal(SAVE_VERSION), state: worldSchema })
const legacyId = z.enum(originalCountryIds)
const legacyFields = {
  ruleset: z.literal('foundation-1'),
  seed: seedSchema,
  player: legacyId,
  treasury: z.record(legacyId, amount),
  reports: z.array(reportSchema).max(HISTORY_LIMIT),
}
const v1 = z.strictObject({
  version: z.literal(1),
  state: z.strictObject({
    ...legacyFields,
    year: z.int().min(START_YEAR),
    month: z.int().min(1).max(12),
  }),
})
const v2 = z.strictObject({
  version: z.literal(2),
  state: z
    .strictObject({ ...legacyFields, turn: amount })
    .refine((s) => ledgerMatches(s.reports, s.turn, s.treasury[s.player])),
})

export function encodeSave(state: WorldState) {
  return current.parse({ version: SAVE_VERSION, state })
}

export function decodeSave(raw: unknown): WorldState {
  const header = z.object({ version: z.int().positive() }).safeParse(raw)
  if (!header.success) throw new GameError('INVALID_SAVE')
  const version = header.data.version
  if (version > SAVE_VERSION) throw new GameError('FUTURE_SAVE')
  const meta = z.object({ state: z.object({ ruleset: z.string() }) }).safeParse(raw)
  if (!meta.success) throw new GameError('INVALID_SAVE')
  if (meta.data.state.ruleset !== (version === SAVE_VERSION ? RULESET : 'foundation-1'))
    throw new GameError('UNKNOWN_RULESET')

  let candidate = raw
  if (version === 1) {
    const old = v1.safeParse(raw)
    if (!old.success) throw new GameError('INVALID_SAVE')
    const { year, month, ...state } = old.data.state
    candidate = { version: 2, state: { ...state, turn: monthIndex({ year, month }) } }
  }
  if (version <= 2) {
    const old = v2.safeParse(candidate)
    if (!old.success) throw new GameError('INVALID_SAVE')
    const state = old.data.state
    const world = initialWorld(state.seed, state.player, { ...calendarAt(state.turn), day: 1 })
    for (const id of originalCountryIds) world.countries[id].economy.treasury = state.treasury[id]
    world.reports = state.reports
    candidate = { version: SAVE_VERSION, state: world }
  }
  const decoded = current.safeParse(candidate)
  if (!decoded.success) throw new GameError('INVALID_SAVE')
  return decoded.data.state
}
