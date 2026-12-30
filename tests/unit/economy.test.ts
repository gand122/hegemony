import { describe, expect, it } from 'vitest'
import { debtLimit } from '../../src/engine/economy/budget'
import { countries, previousCountryIds, countryIds, type CountryId } from '../../src/data/countries'
import { pairs, sectors } from '../../src/data/industries'
import { byKey, goodIds, goods, resourceCatalog } from '../../src/data/resources'
import { monthIndex } from '../../src/engine/calendar'
import { execute, type GameCommand, type WorldState } from '../../src/engine/engine'
import { outlay, revenue, type Policy } from '../../src/engine/economy/model'
import {
  duration,
  plantLimit,
  references,
  requirements,
  storageLimit,
} from '../../src/engine/economy/scenario'
import { decodeSave, encodeSave } from '../../src/engine/saves'
import prior from '../fixtures/daily-v3.json'

// Условные игровые данные. Финансовые и материальные проверки проходят через штатные команды.
const start = (player: CountryId = 'RUS') =>
  execute(null, { type: 'start', player, seed: 'HEGEMONY-2027' })
const next = (w: WorldState) => execute(w, { type: 'advance', expectedTurn: monthIndex(w.date) })
const run = (w: WorldState, n: number) => {
  for (let i = 0; i < n; i++) w = next(w)
  return w
}
const own = (w: WorldState) => w.countries[w.player].economy
type Decision = Extract<GameCommand, { serial: number }>
type Intent<T> = T extends Decision ? Omit<T, 'serial'> : never
const decide = (w: WorldState, cmd: Intent<Decision>) =>
  execute(w, { ...cmd, serial: w.decisionSerial })
const policy = (w: WorldState, p: Partial<Policy>) =>
  decide(w, { type: 'setPolicy', policy: { ...own(w).policy, ...p } })
const restore = (w: WorldState) => decodeSave(JSON.parse(JSON.stringify(encodeSave(w))))

describe('Ввод мощностей и ограничения производства', () => {
  it('все цены и рецепты помечены как условные и ссылаются на существующие ресурсы', () => {
    expect(resourceCatalog.dataKind).toBe('fictional-game-data')
    for (const id of countryIds)
      for (const sector of sectors)
        for (const recipe of references[id].lines[sector]) {
          for (const [key, n] of [...pairs(recipe.inputs), ...pairs(recipe.outputs)]) {
            expect(goodIds).toContain(key)
            expect(Number.isInteger(n) && n > 0).toBe(true)
          }
        }
  })
  it.each(['public', 'private'] as const)(
    'строительство %s требует оплаченных этапов и начинает выпуск в следующем периоде',
    (owner) => {
      const w = start(),
        old = own(w).plants.metallurgy,
        req = requirements('RUS', 'metallurgy', 'build')
      const cmd = {
        type: 'orderWorks',
        target: 'metallurgy',
        kind: 'build',
        owner,
        serial: 0,
      } as const
      let built = execute(w, cmd)
      expect(own(built).treasury).toBe(own(w).treasury)
      expect(own(built).plants.metallurgy).toEqual(old)
      expect(() => execute(built, cmd)).toThrow('STALE_TURN')
      const stages = duration('metallurgy', 'build')
      for (let i = 1; i <= stages; i++) {
        const before = built
        built = next(restore(built))
        const e = own(built),
          b = e.budget!
        expect(e.plants.metallurgy[owner]).toBe(old[owner] + Number(i === stages))
        expect(b.industryWorks).toBe(owner === 'public' ? req.cash : Math.ceil(req.cash / 2))
        expect(e.market.steel.building).toBe(req.materials.steel)
        expect(e.market.equipment.building).toBe(req.materials.equipment)
        expect(e.builders).toBe(req.crew)
        expect(e.treasury).toBe(
          own(before).treasury + revenue(b) - outlay(b) + b.borrowed - b.repaid
        )
        expect(() => execute(built, { type: 'advance', expectedTurn: i - 1 })).toThrow('STALE_TURN')
      }
      expect(own(built).projects).toHaveLength(0)
      expect(built.history.at(-1)?.completions).toEqual([
        { target: 'metallurgy', kind: 'build', owner },
      ])
      expect(own(next(built)).plants.metallurgy.capacity).toBe(
        own(built).plants.metallurgy.capacity + 4
      )
    }
  )
  it('учитывает полные месяцы работ и останавливает неоплаченные этапы', () => {
    let w = execute(start(), { type: 'stepDay', expectedDay: 0 })
    w = decide(w, { type: 'orderWorks', target: 'metallurgy', kind: 'modernize', owner: 'public' })
    w = next(w)
    expect(own(w).projects[0]?.stages).toBe(0)
    w = next(policy(w, { industryShare: 0 }))
    expect(own(w).projects[0]?.status).toBe('budget')
    expect(own(w).budget?.industryWorks).toBe(0)
    w = run(policy(w, { industryShare: 25 }), duration('metallurgy', 'modernize') - 1)
    // Изолируем дефицит перед последним этапом независимо от масштаба стартовой экономики.
    const components = own(w).market.electronics
    components.discarded += components.stock
    components.stock = 0
    w = next(w)
    expect(own(w).projects[0]).toMatchObject({
      stages: 2,
      status: 'materials',
      missing: 'electronics',
    })
    w = decide(w, {
      type: 'signTrade',
      direction: 'import',
      partner: 'CHN',
      good: 'electronics',
      quantity: 75,
    })
    w = run(w, 2)
    expect(own(w).plants.metallurgy.modernized).toBe(1)
    expect(own(next(w)).plants.metallurgy.capacity).toBe(own(w).plants.metallurgy.capacity + 2)
  })
  it('не списывает деньги и не создаёт оборудование при нехватке материалов или частного капитала', () => {
    for (const reason of ['materials', 'capital'] as const) {
      const w = start(),
        e = own(w)
      if (reason === 'materials') e.market.equipment.stock = e.market.equipment.opening = 0
      else e.privateCapital = 0
      const result = next(
        decide(w, { type: 'orderWorks', kind: 'build', target: 'energy', owner: 'private' })
      )
      expect(own(result).projects[0]).toMatchObject({ stages: 0, status: reason })
      expect(own(result).budget?.industryWorks).toBe(0)
      expect(own(result).market.steel.building).toBe(0)
    }
  })
  it('распределяет ограниченных специалистов по очереди и вводит инфраструктуру один раз', () => {
    let w = policy(start(), { industryShare: 60, infrastructureShare: 20 })
    for (let i = 0; i < 3; i++)
      w = decide(w, { type: 'orderWorks', kind: 'build', target: 'agriculture', owner: 'public' })
    w = next(w)
    expect(own(w).projects.map((p) => p.status)).toEqual(['working', 'working', 'specialists'])
    const project = own(w).projects[0]!
    const cancelled = decide(w, { type: 'cancelWorks', project: project.id })
    expect(own(cancelled).treasury).toBe(own(w).treasury)
    expect(own(cancelled).projects).toHaveLength(2)
    let road = decide(start(), {
      type: 'orderWorks',
      kind: 'build',
      target: 'infrastructure',
      owner: 'public',
    })
    road = run(road, 4)
    expect(own(road).infrastructure).toBe(50)
    road = next(road)
    expect(own(road).infrastructure).toBe(55)
    expect(own(road).projects).toHaveLength(0)
    expect(own(next(road)).infrastructure).toBe(55)
  })
})
describe('Налоги, торговля и сохранения', () => {
  it('при длительном дефиците кредит исчерпывается; профицит сверх резерва возвращается плательщикам', () => {
    // Изолируем кредитный предел от досрочной смены кабинета. Проверяем один
    // период с почти исчерпанной линией и отдельный с полной казной.
    const manual = decide(start(), { type: 'delegate', mode: 'manual', limit: 500 })
    const limit = Math.max(countries.RUS.initialTreasury * 3, Math.round(countries.RUS.gdp / 4))
    const solvent = structuredClone(manual)
    own(solvent).treasury = limit
    const normal = own(next(policy(solvent, { incomeTax: 35, businessTax: 32 })))
    expect(normal.treasury).toBe(limit)
    expect(normal.budget!.refunds).toBeGreaterThan(0)
    own(manual).treasury = 0
    const debtCap = debtLimit('RUS', own(manual))
    own(manual).debt = debtCap - 100
    const stressed = own(run(policy(manual, { businessTax: 0, incomeTax: 0, spending: 150 }), 2))
    expect(stressed.debt).toBe(debtCap)
    expect(stressed.budget!.borrowed).toBe(0)
    expect(stressed.treasury).toBe(0)
    expect(outlay(stressed.budget!)).toBeLessThan(stressed.budget!.planned)
    expect(stressed.gdp).toBeLessThan(normal.gdp)
  }, 15000)
  it('налоги меняют следующую ведомость; дефицит вызывает заём, проценты и затем погашение', () => {
    const w = start(),
      defaultMonth = next(w)
    const raised = next(policy(w, { incomeTax: 30, businessTax: 35 }))
    expect(own(raised).budget!.wages).toBeGreaterThan(own(defaultMonth).budget!.wages)
    expect(own(raised).budget!.profits).toBeGreaterThan(own(defaultMonth).budget!.profits)
    expect(own(raised).gdp).not.toBe(own(defaultMonth).gdp)
    const stressed = run(policy(w, { incomeTax: 0, businessTax: 0, spending: 150 }), 18)
    const b = own(stressed).budget!
    expect(own(stressed).debt).toBeGreaterThan(0)
    const inherited = own(stressed).bondBase!
    expect(b.interest).toBe(Math.ceil((inherited * 5 + (b.openingDebt - inherited) * 30) / 10000))
    expect(b.borrowed).toBeGreaterThan(0)
    expect(own(stressed).treasury).toBe(0)
    const recovered = next(policy(stressed, { incomeTax: 48, businessTax: 45, spending: 50 }))
    expect(own(recovered).budget!.repaid).toBeGreaterThan(0)
    expect(own(recovered).debt).toBeLessThan(own(stressed).debt)
    expect(recovered.reports.at(-1)?.repaid).toBe(own(recovered).budget!.repaid)
  })
  it('договор перемещает именно оплаченный товар, использует перевозки и поддерживает цепочку', () => {
    const w = decide(start('KOR'), { type: 'delegate', mode: 'manual', limit: 0 })
    const off = decide(w, { type: 'endTrade', partner: 'CHN', good: 'rareEarths' })
    const active = decide(off, {
      type: 'signTrade',
      direction: 'import',
      partner: 'CHN',
      good: 'rareEarths',
      quantity: 20,
    })
    const after = next(active)
    const deal = after.routes.find((r) => r.buyer === 'KOR' && r.good === 'rareEarths')!
    expect(deal.shipped).toBe(20)
    expect(own(after).market.rareEarths.imports).toBe(20)
    const taiwan = after.routes.find(
      (r) => r.buyer === 'TWN' && r.seller === 'CHN' && r.good === 'rareEarths'
    )!
    expect(taiwan.shipped).toBe(14)
    expect(after.countries.CHN.economy.market.rareEarths.exports).toBe(20 + taiwan.shipped)
    expect(own(after).importBill).toBe(20 * deal.price)
    expect(own(after).market.freight.shipping).toBeGreaterThanOrEqual(3)
    const a = run(after, 11),
      b = run(off, 12)
    expect(own(a).market.chips.produced).toBeGreaterThan(own(b).market.chips.produced)
    expect(own(a).importShare).toBeGreaterThan(own(b).importShare)
    expect(own(a).market.rareEarths.price).toBeLessThan(own(b).market.rareEarths.price)
  })
  it('отклоняет самоторговлю, встречный дубль, неверные доли и отмену чужого договора', () => {
    const w = start()
    for (const cmd of [
      { type: 'signTrade', partner: 'RUS', good: 'gas', quantity: 1, direction: 'import' },
      { type: 'signTrade', partner: 'IND', good: 'gas', quantity: 1, direction: 'import' },
      { type: 'signTrade', partner: 'USA', good: 'coal', quantity: -1, direction: 'export' },
      { type: 'endTrade', partner: 'CAN', good: 'oil' },
      { type: 'setPolicy', policy: { ...own(w).policy, infrastructureShare: 99 } },
      { type: 'orderWorks', target: 'infrastructure', owner: 'private', kind: 'build' },
    ])
      expect(() => execute(w, { ...cmd, serial: 0 })).toThrow('INVALID_COMMAND')
    expect(own(w).projects).toHaveLength(0)
  })
  it('при отсутствии средств продавец не расходует товар на безвозмездную поставку', () => {
    let w = decide(start('USA'), { type: 'delegate', mode: 'manual', limit: 0 })
    // Isolate the buyer. Same-month export receipts otherwise fund later imports.
    for (const route of w.routes.filter((r) => r.seller === 'USA')) {
      w = decide(w, { type: 'endTrade', partner: route.buyer, good: route.good })
    }
    const e = own(w),
      other = w.countries.BRA.economy
    other.openingFx = other.fx += e.fx
    e.openingFx = e.fx = 0
    const a = next(w)
    expect(a.routes.find((r) => r.buyer === 'USA' && r.good === 'oil')).toMatchObject({
      shipped: 0,
      constraint: 'funds',
    })
    expect(own(a).importBill).toBe(0)
    expect(
      a.routes.filter((r) => r.buyer === 'USA').every((r) => !r.shipped && r.constraint === 'funds')
    ).toBe(true)
  })
  it('продолжает подлинное сохранение v3 с его даты без повторного закрытия бюджета', () => {
    const m = decodeSave(prior)
    expect(m.date).toEqual(prior.state.date)
    expect(m.rng).toEqual(prior.state.rng)
    expect(m.events).toEqual(prior.state.events)
    expect(m.reports).toEqual(prior.state.reports)
    expect(m.history).toEqual([])
    for (const id of previousCountryIds) {
      expect(m.countries[id].economy.treasury).toBe(prior.state.countries[id].economy.treasury)
      expect(m.countries[id].population).toBe(prior.state.countries[id].population)
    }
    expect(next(m)).toEqual(next(restore(m)))
    expect(next(m).history.map((p) => p.turn)).toEqual([2])
    expect(encodeSave(m).version).toBe(7)
  })
  it('отклоняет повреждённые балансы, валютные проводки и историю', () => {
    const w = next(start())
    for (const corrupt of [
      (s: WorldState) => {
        own(s).market.copper.stock++
      },
      (s: WorldState) => {
        own(s).fx++
      },
      (s: WorldState) => {
        own(s).budget!.borrowed++
      },
      (s: WorldState) => {
        s.history = []
      },
      (s: WorldState) => {
        own(s).plants.machinery.lineBatches[0]!++
      },
    ]) {
      const file = encodeSave(w)
      corrupt(file.state)
      expect(() => decodeSave(file)).toThrow('INVALID_SAVE')
    }
  })
})

it('22 экономики за десять лет сохраняют сырьё, пределы роста, труд и непрерывность бюджета', () => {
  let w = decide(start(), { type: 'delegate', mode: 'manual', limit: 500 })
  const check = (ok: boolean, where: string) => {
    if (!ok) throw new Error(where)
  }
  let checkPoint: WorldState | undefined
  for (let turn = 1; turn <= 120; turn++) {
    if (turn === 6)
      w = decide(w, {
        type: 'orderWorks',
        kind: 'build',
        owner: 'private',
        target: 'microelectronics',
      })
    if (turn === 23) w = policy(w, { spending: 120, incomeTax: 18 })
    if (turn === 49)
      w = decide(w, {
        type: 'signTrade',
        partner: 'CAN',
        good: 'lithium',
        quantity: 5,
        direction: 'import',
      })
    const previous = w
    if (turn === 101) checkPoint = restore(w)
    w = next(w)
    const net = byKey(goodIds, () => 0)
    for (const id of countryIds) {
      const e = w.countries[id].economy,
        old = previous.countries[id].economy,
        b = e.budget!
      const where = id + ' · ' + turn
      check(e.gdp > 0 && e.gdp <= countries[id].gdp * 3.2, where + ' GDP')
      check(
        e.treasury === old.treasury + revenue(b) - outlay(b) + b.borrowed - b.repaid &&
          e.debt === old.debt + b.borrowed - b.repaid,
        where + ' budget'
      )
      check(e.treasury >= 0 && e.debt <= debtLimit(id, e), where + ' debt')
      check(e.fx === old.fx + e.exportSales - e.importBill, where + ' FX')
      const input = byKey(goodIds, () => 0),
        output = byKey(goodIds, () => 0)
      let jobs = e.servicesJobs + e.builders
      for (const s of sectors) {
        const p = e.plants[s]
        check(
          p.public + p.private <= plantLimit(id, s) && p.batches <= p.capacity,
          where + ' capacity'
        )
        jobs += p.workers
        references[id].lines[s].forEach((line, i) => {
          const n = p.lineBatches[i]!
          for (const [g, q] of pairs(line.inputs)) input[g] += q * n
          for (const [g, q] of pairs(line.outputs)) output[g] += q * n
        })
      }
      check(
        jobs === e.employed && e.employed <= e.workforce && e.builders <= e.specialists,
        where + ' jobs'
      )
      for (const g of goodIds) {
        const m = e.market[g]
        check(
          m.opening === old.market[g].stock &&
            m.stock ===
              m.opening +
                m.produced +
                m.imports -
                m.exports -
                m.industrial -
                m.building -
                m.shipping -
                m.consumed -
                m.discarded,
          where + ' ' + g
        )
        check(
          m.industrial === input[g] && m.produced === output[g] && m.stock <= storageLimit(id, g),
          where + ' recipe ' + g
        )
        check(
          Number.isSafeInteger(m.stock) &&
            m.stock >= 0 &&
            m.price > 0 &&
            m.price <= 3 * goods[g][0],
          where + ' limits'
        )
        net[g] += m.imports - m.exports
      }
    }
    expect(Object.values(net).every((n) => n === 0)).toBe(true)
    const point = w.history.at(-1)!
    expect(point.causes.industry + point.causes.services).toBe(own(w).gdp - own(previous).gdp)
    expect(point.turn).toBe(turn)
  }
  expect(w.date).toEqual({ year: 2037, month: 1, day: 1 })
  expect(w.history).toHaveLength(120)
  expect(w.history.some((p) => p.completions.length > 0)).toBe(true)
  expect(run(checkPoint!, 20)).toEqual(w)
  expect(next(restore(w))).toEqual(next(w))
}, 30000)
