import { describe, expect, it } from 'vitest'
import { countries, countryIds, dataKind } from '../../src/data/countries'
import { industries } from '../../src/data/industries'
import { technologies } from '../../src/data/technologies'
import { calendarAt, monthIndex } from '../../src/engine/calendar'
import { execute } from '../../src/engine/engine'
import { HISTORY_LIMIT, worldSchema, type World } from '../../src/engine/model'
import { settleMonth } from '../../src/engine/treasury'

// Условные игровые данные для проверки foundation-1.
const start = (seed = 'fixture-a') => execute(null, { type: 'start', player: 'RUS', seed })
const next = (s: World) => execute(s, { type: 'advance', expectedTurn: monthIndex(s.date) })
function run(count: number, seed?: string) {
  let world = start(seed)
  for (let i = 0; i < count; i++) world = next(world)
  return world
}

describe('Команды и календарь', () => {
  it('первый день, 22 казначейства и независимые снимки', () => {
    const world = start()
    const original = structuredClone(world)
    const result = next(world)
    expect(world.date).toEqual({ year: 2027, month: 1, day: 1 })
    expect(Object.keys(world.countries)).toHaveLength(22)
    expect(world).toEqual(original)
    expect(monthIndex(result.date)).toBe(1)
    expect(result.countries).not.toBe(world.countries)
  })
  it.each([
    { type: 'start', player: 'XX', seed: 'a' },
    { type: 'start', player: 'RUS', seed: '   ' },
    { type: 'start', player: 'RUS', seed: 'x'.repeat(97) },
    { type: 'advance', expectedTurn: -1 },
    { type: 'advance', expectedTurn: 0.1 },
    { type: 'advance', expectedTurn: 0, hidden: true },
    { type: 'write-treasury', amount: 0 },
  ])('отклоняет недопустимую команду %#', (command) => {
    expect(() => execute(start(), command)).toThrow('INVALID_COMMAND')
  })
  it('требует активную кампанию и исключает повтор одного хода', () => {
    expect(() => execute(null, { type: 'advance', expectedTurn: 0 })).toThrow('NO_CAMPAIGN')
    expect(() => execute(run(1), { type: 'advance', expectedTurn: 0 })).toThrow('STALE_TURN')
  })
  it('нормализует seed при создании', () => expect(start('  мир  ').seed).toBe('мир'))
  it('проходит декабрь 2070 года и сохраняет непрерывный журнал', () => {
    const dec = run(527)
    expect(calendarAt(monthIndex(dec.date))).toEqual({ year: 2070, month: 12 })
    const jan = next(dec)
    expect(calendarAt(monthIndex(jan.date))).toEqual({ year: 2071, month: 1 })
    expect(jan.reports).toHaveLength(HISTORY_LIMIT)
    expect(jan.reports[0]?.turn).toBe(monthIndex(jan.date) - HISTORY_LIMIT + 1)
    expect(worldSchema.safeParse(jan).success).toBe(true)
  }, 30000)
  it.each([-1, 0.2, NaN, Infinity])('отклоняет номер месяца %s', (invalid) => {
    expect(() => calendarAt(invalid)).toThrow()
  })
})

describe('Численные инварианты и воспроизведение', () => {
  it('одинаковый журнал команд воспроизводит все остатки и отчёты', () => {
    expect(run(40, 'fixture-a')).toEqual(run(40, 'fixture-a'))
    expect(run(40, 'fixture-a').countries.RUS.economy.treasury).not.toEqual(
      run(40, 'fixture-b').countries.RUS.economy.treasury
    )
  })
  it('закрепляет контрольный результат первого месяца', () => {
    expect(run(1, 'HEGEMONY-2027').reports[0]).toEqual({
      turn: 1,
      opening: 186400,
      income: 24206,
      spent: 23377,
      repaid: 414,
      closing: 186815,
    })
  })
  it('порядок расчёта стран не меняет подпотоки', () => {
    const collect = (ids: (typeof countryIds)[number][]) =>
      Object.fromEntries(
        ids.map((id) => [id, settleMonth('fixture-a', 1, id, countries[id].initialTreasury)])
      )
    expect(collect([...countryIds].reverse())).toEqual(collect([...countryIds]))
  })
  it('не тратит больше доступного при пустой казне', () => {
    const r = settleMonth('fixture-a', 1, 'USA', 0)
    expect(r.spent).toBeLessThan(countries.USA.monthlyExpenses)
    expect(r.closing).toBe(0)
    expect(r.spent).toBe(r.income)
  })
  it.each([NaN, Infinity, -Infinity, -1, 1.5, 2 ** 53])(
    'отклоняет недопустимый остаток %s',
    (invalid) => {
      const original = start()
      original.countries.RUS.economy.treasury = invalid
      expect(() => next(original)).toThrow('INVALID_STATE')
    }
  )
  it('отклоняет результат сложения с потерей точности', () => {
    const world = start()
    world.countries.RUS.economy.treasury = Number.MAX_SAFE_INTEGER
    expect(() => next(world)).toThrow()
    expect(monthIndex(world.date)).toBe(0)
  })
  it('определения отраслей и технологий ссылаются на известные записи', () => {
    expect(industries.dataKind).toBe(dataKind)
    expect(technologies.dataKind).toBe(dataKind)
    const seen = new Set<string>()
    for (const row of technologies.entries) {
      expect(industries.entries.some((i) => i.id === row.industry)).toBe(true)
      expect(row.prerequisites.every((key) => seen.has(key))).toBe(true)
      expect(row.researchCost).toBeGreaterThan(0)
      seen.add(row.id)
    }
  })
})
