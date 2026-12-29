import { it, expect, describe } from 'vitest'
import { execute, type GameCommand, type WorldState as World } from '../../src/engine/engine'
import { encodeSave, decodeSave } from '../../src/engine/saves'
import { elapsedDays, monthIndex } from '../../src/engine/calendar'
import { countryIds, previousCountryIds, countries } from '../../src/data/countries'
import { strategies, strategyIds } from '../../src/data/strategies'
import { goodIds } from '../../src/data/resources'
import { forecast } from '../../src/engine/economy/forecast'
import { quote, ship } from '../../src/engine/economy/trade'
import { needs, proposals } from '../../src/engine/economy/minister'
import { advice, signals } from '../../src/engine/government/advisor'
import legacy from '../fixtures/economy-v4.json'

// Все партии и числа условны. Файл v4 экспортирован из 0.3.0 с начатым проектом.
const start = () => execute(null, { type: 'start', seed: 'HEGEMONY-2027', player: 'RUS' })
type Input<C> = C extends { serial: number } ? Omit<C, 'serial'> : never
const act = (w: World, c: Input<GameCommand>) => execute(w, { ...c, serial: w.decisionSerial })
const next = (w: World) => execute(w, { type: 'advance', expectedTurn: monthIndex(w.date) })
const own = (w: World) => w.countries[w.player].economy
const minister = (w: World) => w.government.economy
function shortage() {
  const w = start()
  const market = own(w).market.electronics
  market.stock = market.opening = 0
  return w
}
describe('Мандат и материальный баланс', () => {
  it('продолжает подлинный v4 в ручном режиме и сохраняет старые проводки', () => {
    const w = decodeSave(legacy)
    const {
      government,
      ruleset,
      science,
      domestic,
      politicalStartTurn,
      countries: expanded,
      ...rest
    } = w
    expect(politicalStartTurn).toBe(1)
    expect(domestic.RUS.ruler).toBe('union')
    const retained = Object.fromEntries(previousCountryIds.map((k) => [k, expanded[k]]))
    expect({ ...rest, countries: retained, ruleset: legacy.state.ruleset }).toEqual(legacy.state)
    expect(ruleset).toBe('politics-1')
    expect(science.RUS.queue).toEqual([])
    expect(government.economy.mode).toBe('manual')
    expect(own(next(w)).projects[0]?.stages).toBe(2)
    expect(decodeSave(encodeSave(w))).toEqual(w)
  })
  it('проверяет стартовые условия всех 22 экономик и отказ по испорченной дате обучения', () => {
    const w = start()
    for (const id of countryIds) {
      expect(w.countries[id].economy.gdp).toBe(countries[id].gdp)
      expect(w.countries[id].economy.treasury).toBe(countries[id].initialTreasury)
    }
    w.government.tutorial.start = 1000000
    expect(() => decodeSave({ version: 7, state: w })).toThrow('INVALID_SAVE')
  })
  it('покупает только при дефиците и списывает за фактический ввоз в пределах поручения', () => {
    const w = act(shortage(), { type: 'delegate', mode: 'partial', limit: 120 })
    expect(needs(w)[0]?.action.good).toBe('electronics')
    const after = next(w),
      e = own(after)
    const sale = minister(after).log.find((r) => r.type === 'supply')
    if (!sale || sale.type !== 'supply') throw new Error('Нет поставки')
    expect(sale.good).toBe('electronics')
    expect(sale.quantity).toBe(e.market.electronics.imports)
    expect(sale.cost).toBe(e.importBill)
    expect(e.importBill).toBeLessThanOrEqual(120)
    expect(after.countries[sale.seller].economy.market.electronics.exports).toBeGreaterThanOrEqual(
      sale.quantity
    )
    expect(e.fx).toBe(e.openingFx - e.importBill + e.exportSales)
    expect(next(decodeSave(encodeSave(w)))).toEqual(after)
    const off = act(w, { type: 'resolve', task: 'supply', approve: false, turn: 0 })
    expect(own(next(off)).importBill).toBe(0)
    expect(own(next(act(w, { type: 'delegate', mode: 'full', limit: 0 }))).importBill).toBe(0)
  })
  it('исчерпывает одну и ту же партию лишь один раз, включая реэкспорт у нетто-импортёра', () => {
    const w = start()
    const stock = w.countries.KOR.economy.market.rareEarths
    stock.stock = stock.opening = 0
    const { copy, periods } = forecast(w)
    const m = copy.countries.KOR.economy.market.rareEarths
    expect(m.produced).toBe(0)
    expect(m.imports).toBe(8)
    const route = {
      seller: 'KOR',
      buyer: 'RUS',
      good: 'rareEarths',
      quantity: 7,
      price: 0,
      shipped: 0,
      constraint: 'new',
    } as const
    expect(quote(copy, periods, route).capacity).toBe(8)
    ship(copy, periods, { ...route })
    expect(m.imports).toBeGreaterThan(m.exports)
    const later = { ...route, buyer: 'FRA' as const, quantity: 200 }
    ship(copy, periods, later)
    expect(later.shipped).toBe(1)
    expect(quote(copy, periods, route).capacity).toBe(0)
    expect(m.stock).toBe(0)
    expect(m.exports).toBe(m.imports)
  })
  it('не изменяет формулы при смене уровня, позволяет согласовать проект или снять его с плана', () => {
    const w = start()
    expect(minister(w).mode).toBe('partial')
    const full = act(w, { type: 'management', level: 'casual' })
    const manual = act(full, { type: 'management', level: 'expert' })
    expect(minister(manual).mode).toBe('manual')
    expect(next(full).countries).toEqual(next(manual).countries)
    const partial = act(manual, { type: 'management', level: 'standard' })
    expect(minister(partial).mode).toBe('partial')
    const plan = act(partial, { type: 'strategy', strategy: 'energy' })
    expect(proposals(plan).invest).toBe(true)
    expect(own(next(plan)).projects).toHaveLength(0)
    expect(
      own(act(plan, { type: 'resolve', turn: 0, task: 'invest', approve: true })).projects[0]
        ?.target
    ).toBe('energy')
    const delegated = act(plan, { type: 'delegate', mode: 'full', limit: 300 })
    expect(own(next(delegated)).projects[0]?.target).toBe('energy')
    expect(
      own(next(act(delegated, { type: 'resolve', task: 'invest', approve: false, turn: 0 })))
        .projects
    ).toHaveLength(0)
    expect(() => act(delegated, { type: 'delegate', mode: 'partial', limit: -1 })).toThrow()
  })
  it('оставляет налоги игроку даже при долге и полном делегировании', () => {
    let w = act(start(), { type: 'management', level: 'casual' })
    w = act(w, {
      type: 'setPolicy',
      policy: { ...own(w).policy, incomeTax: 0, businessTax: 0, spending: 150 },
    })
    for (let i = 0; i < 15; i++) w = next(w)
    expect(own(w).policy.incomeTax).toBe(0)
    expect(advice(w).some((item) => item.reason === 'tax')).toBe(true)
    const result = act(w, { type: 'resolve', task: 'tax', approve: true, turn: 15 })
    expect(own(result).policy.incomeTax).toBe(3)
    expect(() => act(result, { type: 'resolve', task: 'tax', approve: true, turn: 15 })).toThrow()
  })
  it('уроки следуют командам, дни считаются обычным тиком, можно прервать и повторить', () => {
    let w = act(start(), { type: 'lesson', action: 'begin' })
    expect(() => act(w, { type: 'lesson', action: 'review' })).toThrow()
    w = act(w, { type: 'lesson', action: 'skip' })
    w = act(w, { type: 'lesson', action: 'begin' })
    w = act(w, { type: 'lesson', action: 'indicators' })
    w = next(w)
    expect(w.government.tutorial.step).toBe('strategy')
    w = act(w, { type: 'strategy', strategy: 'technology' })
    w = act(w, { type: 'setPolicy', policy: { ...own(w).policy, industryShare: 20 } })
    w = act(w, { type: 'delegate', mode: 'partial', limit: 350 })
    const result = act(w, { type: 'lesson', action: 'observe' })
    while (elapsedDays(w.date) < 99)
      w = execute(w, { type: 'stepDay', expectedDay: elapsedDays(w.date) })
    // Ускорение — одно дополнительное распоряжение, обычные тики не меняют его номер.
    expect({ ...w, decisionSerial: w.decisionSerial + 1 }).toEqual(result)
    expect(w.government.tutorial.step).toBe('review')
    w = act(w, { type: 'lesson', action: 'review' })
    expect(act(w, { type: 'lesson', action: 'save' }).government.tutorial.step).toBe('done')
  })
})
it('сравнивает все стратегии за 120 месяцев, включая торговлю, смету и баланс каждого товара', () => {
  const results = strategyIds.map((strategy) => {
    let w = act(act(start(), { type: 'strategy', strategy }), {
      type: 'delegate',
      mode: 'full',
      limit: 500,
    })
    expect(own(w).policy).toMatchObject(strategies[strategy].allocation)
    let purchases = 0
    for (let i = 1; i <= 120; i++) {
      w = next(w)
      const orders = minister(w).log.filter((x) => x.type === 'supply' && x.turn === i)
      const total = orders.reduce((sum, x) => sum + (x.type === 'supply' ? x.cost : 0), 0)
      if (total > 500) throw new Error('Лимит закупок')
      purchases += total
      for (const g of goodIds) {
        let sum = 0
        for (const id of countryIds) {
          const m = w.countries[id].economy.market[g]
          sum += m.imports - m.exports
          if (
            m.stock !==
            m.opening +
              m.produced +
              m.imports -
              m.exports -
              m.consumed -
              m.building -
              m.industrial -
              m.discarded -
              m.shipping
          )
            throw new Error(id + g)
        }
        if (sum !== 0) throw new Error(g)
      }
    }
    const e = own(w)
    expect(e.gdp).toBeGreaterThan(0)
    expect(e.gdp).toBeLessThan(3 * countries.RUS.gdp)
    expect(w.history).toHaveLength(120)
    expect(
      w.history.flatMap((x) => x.completions).some((x) => x.target === strategies[strategy].target)
    ).toBe(true)
    return {
      strategy,
      gdp: e.gdp,
      cash: e.treasury,
      debt: e.debt,
      living: signals(w).living,
      purchases,
      finished: w.history.flatMap((x) => x.completions).length,
    }
  })
  console.table(results)
  expect(new Set(results.map((r) => r.gdp)).size).toBeGreaterThan(4)
}, 90000)
