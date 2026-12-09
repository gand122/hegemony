import { describe, expect, it } from 'vitest'
import { calendarAt } from '../../src/engine/calendar'
import { execute } from '../../src/engine/engine'
import { decodeSave, encodeSave } from '../../src/engine/saves'

// Условные игровые данные обеих редакций сохранения.
const initial = execute(null, { type: 'start', player: 'BRA', seed: 'fixture-migration' })
const next = (state: typeof initial) =>
  execute(state, { type: 'advance', expectedTurn: state.turn })
const inProgress = next(next(initial))
const { turn, ...legacyFields } = inProgress
const older = { version: 1, state: { ...legacyFields, ...calendarAt(turn) } }
const saved = encodeSave(inProgress)
describe('Сохранения и миграции', () => {
  it('проходит JSON round-trip и продолжает тот же поток', () => {
    const loaded = execute(null, { type: 'restore', save: JSON.parse(JSON.stringify(saved)) })
    expect(next(loaded)).toEqual(next(inProgress))
  })
  it('переносит календарь v1 в v2, сохраняет seed, страну и историю', () => {
    const migrated = decodeSave(older)
    expect(migrated).toEqual(inProgress)
    expect(next(migrated)).toEqual(next(inProgress))
    expect(encodeSave(migrated).version).toBe(2)
    expect(older.state.year).toBe(2027)
  })
  it.each([0, 13, 0.5])('отклоняет некорректный месяц v1 %s', (month) => {
    expect(() => decodeSave({ ...older, state: { ...older.state, month } })).toThrow('INVALID_SAVE')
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
    { ...saved, state: { ...inProgress, treasury: { RUS: 15 } } },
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
    bad.state.treasury.BRA++
    expect(() => decodeSave(bad)).toThrow('INVALID_SAVE')
  })
})
