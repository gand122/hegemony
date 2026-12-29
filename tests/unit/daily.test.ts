import { describe, expect, it } from 'vitest'
import { countries, countryIds, type CountryId } from '../../src/data/countries'
import { elapsedDays, followingDay, monthIndex } from '../../src/engine/calendar'
import { execute, type GameCommand, type WorldState } from '../../src/engine/engine'
import { worldSchema } from '../../src/engine/model'
import { decodeSave, encodeSave } from '../../src/engine/saves'

// Условные игровые данные. Все прогоны используют публичную границу команд.
const newGame = (seed = 'fixture-daily', player: CountryId = 'JPN') =>
  execute(null, { type: 'start', player, seed })
const day = (s: WorldState) => execute(s, { type: 'stepDay', expectedDay: elapsedDays(s.date) })
const month = (s: WorldState) => execute(s, { type: 'advance', expectedTurn: monthIndex(s.date) })
function steps(s: WorldState, count: number, step = day) {
  for (let i = 0; i < count; i++) s = step(s)
  return s
}

describe('Суточное ядро', () => {
  it('каждое государство можно выбрать, его ключ единствен и совпадает с ID', () => {
    expect(new Set(countryIds).size).toBe(22)
    for (const id of countryIds) {
      const s = newGame('fixture-roster', id)
      expect(s.player).toBe(id)
      expect(Object.keys(s.countries).sort()).toEqual([...countryIds].sort())
      expect(s.countries[id].id).toBe(id)
      expect(s.countries[id].economy.treasury).toBe(countries[id].initialTreasury)
      expect(s.countries[id].politics.regime).toBe(countries[id].regime)
    }
  })
  it('одинаковый seed и команды воспроизводят весь мир, включая события и генератор', () => {
    const commands: GameCommand[] = [
      { type: 'setSpeed', speed: 4 },
      { type: 'setPaused', paused: false },
      ...Array.from({ length: 42 }, (_, expectedDay) => ({ type: 'tick' as const, expectedDay })),
      { type: 'setPaused', paused: true },
      { type: 'stepDay', expectedDay: 42 },
      { type: 'advance', expectedTurn: 1 },
    ]
    const replay = (seed: string) =>
      commands.reduce<WorldState>((s, c) => execute(s, c), newGame(seed))
    const result = replay('fixture-repeat')
    expect(result).toEqual(replay('fixture-repeat'))
    expect(result.rng).not.toEqual(replay('fixture-other').rng)
    expect(result.date).toEqual({ year: 2027, month: 3, day: 1 })
  })
  it('сохранение работающего мира точно восстанавливает скорость, RNG и очередь до поставки', () => {
    const s = execute(execute(steps(newGame(), 6), { type: 'setSpeed', speed: 2 }), {
      type: 'setPaused',
      paused: false,
    })
    const restored = decodeSave(JSON.parse(JSON.stringify(encodeSave(s))))
    expect(restored).toEqual(s)
    const pulse = { type: 'tick', expectedDay: 6 }
    expect(execute(restored, pulse)).toEqual(execute(s, pulse))
    const differentStream = { ...s, rng: newGame('another-seed').rng }
    expect(execute(differentStream, pulse).rng).not.toEqual(execute(s, pulse).rng)
  })
  it('на паузе доступны ручные шаги, при запуске — только импульсы часов', () => {
    const s = newGame()
    expect(() => execute(s, { type: 'tick', expectedDay: 0 })).toThrow('INVALID_COMMAND')
    const running = execute(s, { type: 'setPaused', paused: false })
    expect(() => day(running)).toThrow('INVALID_COMMAND')
    expect(() => month(running)).toThrow('INVALID_COMMAND')
    const advanced = execute(running, { type: 'tick', expectedDay: 0 })
    expect(() => execute(advanced, { type: 'tick', expectedDay: 0 })).toThrow('STALE_TURN')
    const paused = execute(advanced, { type: 'setPaused', paused: true })
    expect(paused.date).toEqual({ year: 2027, month: 1, day: 2 })
    expect(() => execute(paused, { type: 'tick', expectedDay: 1 })).toThrow('INVALID_COMMAND')
  })
  it.each([
    { type: 'setSpeed', speed: 0 },
    { type: 'setSpeed', speed: 3 },
    { type: 'setSpeed', speed: Infinity },
    { type: 'setPaused', paused: 'yes' },
    { type: 'stepDay', expectedDay: 0.1 },
    { type: 'stepDay', expectedDay: -1 },
    { type: 'tick', expectedDay: NaN },
    { type: 'tick', expectedDay: 0, days: 50 },
  ])('отклоняет неверные параметры управления %#', (command) => {
    expect(() => execute(newGame(), command)).toThrow('INVALID_COMMAND')
  })
  it('потребление ежедневно, первая поставка через семь суток, бюджет только на границе месяца', () => {
    const start = newGame(),
      sixth = steps(start, 6),
      seventh = day(sixth)
    expect(sixth.countries.JPN.resources.energyReserve).toBe(countries.JPN.energyReserve - 6)
    expect(sixth.rng).toEqual(start.rng)
    expect(seventh.rng).not.toEqual(start.rng)
    expect(seventh.countries.JPN.resources.energyReserve).toBeGreaterThan(
      sixth.countries.JPN.resources.energyReserve
    )
    expect(seventh.countries.JPN.economy).toEqual(start.countries.JPN.economy)
    expect(seventh.events[0]).toEqual({ type: 'weekly-supply', dueDay: 14 })
    expect(month(seventh)).toEqual(steps(start, 31))
    expect(month(seventh).reports).toHaveLength(1)
  })
  it('учитывает 29 февраля, конец года и невисокосное столетие', () => {
    const feb = steps(newGame(), 13, month)
    const leapDay = steps(feb, 28)
    expect(leapDay.date).toEqual({ year: 2028, month: 2, day: 29 })
    expect(day(leapDay).date).toEqual({ year: 2028, month: 3, day: 1 })
    expect(followingDay({ year: 2100, month: 2, day: 28 })).toEqual({
      year: 2100,
      month: 3,
      day: 1,
    })
    expect(followingDay({ year: 2400, month: 2, day: 28 })).toEqual({
      year: 2400,
      month: 2,
      day: 29,
    })
    expect(
      elapsedDays({ year: 2100, month: 3, day: 1 }) - elapsedDays({ year: 2099, month: 3, day: 1 })
    ).toBe(365)
  })
  it('на общей границе недели, месяца и года выполняет каждую фазу один раз', () => {
    const before = steps(steps(newGame(), 131, month), 30)
    expect(before.date).toEqual({ year: 2037, month: 12, day: 31 })
    expect(before.events.map((e) => e.type)).toEqual([
      'weekly-supply',
      'monthly-budget',
      'annual-population',
    ])
    expect(new Set(before.events.map((e) => e.dueDay)).size).toBe(1)
    const after = day(before)
    expect(after.date).toEqual({ year: 2038, month: 1, day: 1 })
    expect(after.rng).not.toEqual(before.rng)
    expect(after.reports.at(-1)?.turn).toBe(132)
    const target = Math.round(
      (countries.JPN.population * countries.JPN.populationTargetPercent) / 100
    )
    const n = before.countries.JPN.population
    expect(after.countries.JPN.population).toBe(
      n + Math.trunc((target - n) / 100) + after.domestic.JPN.migration
    )
    expect(countryIds.reduce((total, id) => total + after.domestic[id].migration, 0)).toBe(0)
    expect(day(after).countries.JPN.population).toBe(after.countries.JPN.population)
    expect(after.events.every((e) => e.dueDay > elapsedDays(after.date))).toBe(true)
  })
  it('отклоняет несогласованный календарь, очереди, государства и испорченный PRNG', () => {
    const s = newGame()
    const invalid = [
      { ...s, date: { year: 2027, month: 2, day: 29 } },
      { ...s, rng: { x: 0, y: 0, z: 0, w: 0 } },
      { ...s, rng: { ...s.rng, x: 2 ** 40 } },
      { ...s, events: [...s.events].reverse() },
      { ...s, events: [s.events[0], s.events[0], s.events[2]] },
      { ...s, events: [{ type: 'weekly-supply', dueDay: 1 }, ...s.events.slice(1)] },
      { ...s, countries: { ...s.countries, JPN: { ...s.countries.JPN, id: 'USA' } } },
      {
        ...s,
        countries: {
          ...s.countries,
          JPN: { ...s.countries.JPN, resources: { energyReserve: -1 } },
        },
      },
      {
        ...s,
        countries: { ...s.countries, JPN: { ...s.countries.JPN, technologyPotential: 101 } },
      },
    ]
    for (const state of invalid)
      expect(() => decodeSave({ version: encodeSave(s).version, state })).toThrow('INVALID_SAVE')
  })
  it('120 лет суточных расчётов сохраняют численные и структурные инварианты', () => {
    let world = newGame()
    for (let year = 0; year < 120; year++) {
      world = steps(world, 12, month)
      expect(worldSchema.safeParse(world).success).toBe(true)
      for (const c of Object.values(world.countries)) {
        expect(Number.isSafeInteger(c.economy.treasury)).toBe(true)
        expect(c.economy.treasury).toBeGreaterThanOrEqual(0)
        expect(c.resources.energyReserve).toBeGreaterThanOrEqual(0)
        expect(c.resources.energyReserve).toBeLessThanOrEqual(100)
        expect(Number.isSafeInteger(c.population)).toBe(true)
      }
    }
    expect(world.date).toEqual({ year: 2147, month: 1, day: 1 })
    expect(world.reports).toHaveLength(24)
    expect(world.events).toHaveLength(3)
    expect(day(decodeSave(encodeSave(world)))).toEqual(day(world))
  }, 60000)
})
