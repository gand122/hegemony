import { describe, expect, it } from 'vitest'
import legacySave from '../fixtures/foundation-v2.json'
import { countries, originalCountryIds } from '../../src/data/countries'
import { calendarAt, monthIndex } from '../../src/engine/calendar'
import { execute, type WorldState } from '../../src/engine/engine'
import { decodeSave, encodeSave, SAVE_VERSION } from '../../src/engine/saves'

// Условная партия из коммита c0d82c5: два завершённых месяца, Бразилия.
const next = (s: WorldState) => execute(s, { type: 'advance', expectedTurn: monthIndex(s.date) })
const { turn, ...legacyFields } = legacySave.state
const older = { version: 1, state: { ...legacyFields, ...calendarAt(turn) } }
const inProgress = decodeSave(legacySave)
const saved = encodeSave(inProgress)

describe('Сохранения и миграции', () => {
  it('проходит JSON round-trip и продолжает тот же поток', () => {
    const loaded = execute(null, { type: 'restore', save: JSON.parse(JSON.stringify(saved)) })
    expect(loaded).toEqual(inProgress)
    expect(next(loaded)).toEqual(next(inProgress))
  })
  it.each([older, legacySave])(
    'переносит формат v$version с исходной датой, игроком и журналом',
    (file) => {
      const migrated = decodeSave(file)
      expect(migrated.date).toEqual({ year: 2027, month: 3, day: 1 })
      expect(migrated.seed).toBe(legacySave.state.seed)
      expect(migrated.player).toBe('BRA')
      expect(migrated.reports).toEqual(legacySave.state.reports)
      expect(migrated.paused).toBe(true)
      for (const id of originalCountryIds)
        expect(migrated.countries[id].economy.treasury).toBe(legacySave.state.treasury[id])
      expect(migrated.countries.JPN.economy.treasury).toBe(countries.JPN.initialTreasury)
      expect(encodeSave(migrated).version).toBe(SAVE_VERSION)
      const result = next(migrated)
      // Контрольные казначейства на 1 апреля из прежнего движка foundation-1.
      expect(
        Object.fromEntries(
          originalCountryIds.map((id) => [id, result.countries[id].economy.treasury])
        )
      ).toEqual({
        RUS: 191060,
        CHN: 780634,
        USA: 582470,
        DEU: 220660,
        IND: 163796,
        BRA: 101391,
      })
    }
  )
  it.each([0, 13, 0.5])('отклоняет некорректный месяц v1 %s', (month) => {
    expect(() => decodeSave({ ...older, state: { ...older.state, month } })).toThrow('INVALID_SAVE')
  })
  it('отклоняет неполный старый мир до добавления новых стран', () => {
    expect(() =>
      decodeSave({ ...legacySave, state: { ...legacySave.state, treasury: { RUS: 15 } } })
    ).toThrow('INVALID_SAVE')
    expect(() => decodeSave({ ...older, state: { ...older.state, reports: [] } })).toThrow(
      'INVALID_SAVE'
    )
  })
  it('отличает более новую версию и неизвестные правила', () => {
    expect(() => decodeSave({ ...saved, version: 99 })).toThrow('FUTURE_SAVE')
    expect(() => decodeSave({ ...saved, state: { ...saved.state, ruleset: 'next' } })).toThrow(
      'UNKNOWN_RULESET'
    )
  })
  it.each([
    null,
    {},
    { version: '2' },
    { ...saved, state: { ...inProgress, player: 'unknown' } },
    { ...saved, state: { ...inProgress, countries: { RUS: inProgress.countries.RUS } } },
    { ...saved, state: { ...inProgress, reports: [] } },
  ])('отклоняет повреждённый снимок %#', (raw) => {
    expect(() => decodeSave(raw)).toThrow('INVALID_SAVE')
  })
  it('проверяет арифметику, порядок и последний остаток журнала', () => {
    for (const field of ['turn', 'closing', 'opening', 'income', 'spent'] as const) {
      const bad = structuredClone(saved)
      bad.state.reports[0]![field]++
      expect(() => decodeSave(bad)).toThrow('INVALID_SAVE')
    }
    const bad = structuredClone(saved)
    bad.state.countries.BRA.economy.treasury++
    expect(() => decodeSave(bad)).toThrow('INVALID_SAVE')
  })
})
