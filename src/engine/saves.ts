import { z } from 'zod'
import { amount, originalCountryIds, previousCountryIds } from '../data/countries'
import { START_YEAR, calendarAt, monthIndex } from './calendar'
import { GameError } from './errors'
import {
  HISTORY_LIMIT,
  RULESET,
  v4State,
  v5State,
  v6State,
  ledgerMatches,
  legacyReportSchema,
  dailyWorldSchema,
  seedSchema,
  worldSchema,
  type WorldState,
} from './model'
import { initialEconomy } from './economy/scenario'
import { initialWorld } from './scenario'

import { newGovernment } from './government/model'
export const SAVE_VERSION = 7 as const
const current = z.strictObject({ version: z.literal(SAVE_VERSION), state: worldSchema })
const legacyId = z.enum(originalCountryIds)
const legacyFields = {
  ruleset: z.literal('foundation-1'),
  seed: seedSchema,
  player: legacyId,
  treasury: z.record(legacyId, amount),
  reports: z.array(legacyReportSchema).max(HISTORY_LIMIT),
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
  if (
    meta.data.state.ruleset !==
    (version === SAVE_VERSION
      ? RULESET
      : version === 6
        ? 'science-1'
        : version === 5
          ? 'ministry-1'
          : version === 4
            ? 'economy-1'
            : version === 3
              ? 'daily-1'
              : 'foundation-1')
  )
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
    const world = initialWorld(
      state.seed,
      state.player,
      { ...calendarAt(state.turn), day: 1 },
      undefined,
      true
    )
    for (const id of originalCountryIds) world.countries[id].economy.treasury = state.treasury[id]
    world.reports = state.reports
    candidate = { version: SAVE_VERSION, state: world }
  }
  if (version === 3) {
    const old = z.strictObject({ version: z.literal(3), state: dailyWorldSchema }).safeParse(raw)
    if (!old.success) throw new GameError('INVALID_SAVE')
    const s = old.data.state
    const world = initialWorld(s.seed, s.player, s.date, undefined, true)
    for (const id of previousCountryIds) {
      const c = s.countries[id]
      world.countries[id] = {
        ...c,
        economy: initialEconomy(id, c.population, c.economy.treasury, c.economy.gdp),
      }
    }
    candidate = {
      version: SAVE_VERSION,
      state: {
        ...world,
        paused: s.paused,
        speed: s.speed,
        rng: s.rng,
        events: s.events,
        reports: s.reports,
      },
    }
  }
  if (version === 4) {
    const old = z.strictObject({ version: z.literal(4), state: v4State }).safeParse(raw)
    if (!old.success) throw new GameError('INVALID_SAVE')
    const government = newGovernment()
    // Существующие ручные партии не должны начинать тратить валюту без решения игрока.
    government.economy.mode = 'manual'
    candidate = {
      version: 5,
      state: { ...old.data.state, ruleset: 'ministry-1', government },
    }
  }
  if (version >= 4 && version <= 6) {
    const old = (
      version === 6
        ? z.strictObject({ version: z.literal(6), state: v6State })
        : z.strictObject({ version: z.literal(5), state: v5State })
    ).safeParse(candidate)
    if (!old.success) throw new GameError('INVALID_SAVE')
    const s = old.data.state
    const base = initialWorld(s.seed, s.player, s.date)
    // Keep every original ledger and contract. The six additions enter with
    // opening inventories and no backdated transactions or artificial reports.
    candidate = {
      version: SAVE_VERSION,
      state: {
        ...base,
        ...s,
        ruleset: RULESET,
        countries: { ...base.countries, ...s.countries },
        science: { ...base.science, ...('science' in s ? s.science : {}) },
      },
    }
  }
  const decoded = current.safeParse(candidate)
  if (!decoded.success) throw new GameError('INVALID_SAVE')
  return decoded.data.state
}
