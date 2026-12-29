import { newGovernment } from '../../src/engine/government/model'
import legacyV4 from '../fixtures/economy-v4.json'
import { it, expect, describe } from 'vitest'
import { execute, type WorldState as World } from '../../src/engine/engine'
import { encodeSave, decodeSave, SAVE_VERSION } from '../../src/engine/saves'
import { monthIndex } from '../../src/engine/calendar'
import { countryIds } from '../../src/data/countries'
import { catalog, technologyIds, type Tech } from '../../src/data/technologies'
import {
  block,
  cost,
  fee,
  rate,
  metrics,
  missing,
  bonus,
  dealBlock,
  checks,
  recommend,
} from '../../src/engine/science/rules'
import { outlay } from '../../src/engine/economy/model'
import type { ScienceAction } from '../../src/engine/science/model'

// Условные игровые сценарии. Изменения входных остатков изолируют дефицит одного фактора.
const start = () => execute(null, { type: 'start', seed: 'HEGEMONY-2027', player: 'RUS' })
const issue = (w: World, action: ScienceAction) =>
  execute(w, { type: 'science', serial: w.decisionSerial, action })
const next = (w: World) => execute(w, { type: 'advance', expectedTurn: monthIndex(w.date) })
const run = (w: World, months: number) => {
  for (let i = 0; i < months; i++) w = next(w)
  return w
}
const add = (w: World, tech: Tech) => issue(w, { kind: 'enqueue', tech })
const state = (w: World) => w.science.RUS
const economy = (w: World) => w.countries.RUS.economy

describe('Граф и ограничения зрелости', () => {
  it('содержит ветвление, слияния и только более ранние предпосылки', () => {
    const seen = new Set<Tech>()
    for (const t of technologyIds) {
      const spec = catalog[t]
      expect(spec.prerequisites.every((key) => seen.has(key))).toBe(true)
      expect([0, 1, 2, 3].reduce((sum, i) => sum + cost(t, i), 0)).toEqual(spec.researchCost)
      seen.add(t)
    }
    expect(seen.size).toBe(20)
    expect(technologyIds.filter((t) => catalog[t].prerequisites.length > 1).length).toBeGreaterThan(
      5
    )
  })
  it('проверяет все ветви и не допускает обход командой, покупкой или подменой сохранения', () => {
    const w = start()
    expect(missing(state(w), 'chips', 0)).toEqual(['computing'])
    expect(() => add(w, 'chips')).toThrow('INVALID_COMMAND')
    expect(() => issue(w, { kind: 'license', partner: 'CHN', tech: 'chips' })).toThrow(
      'INVALID_COMMAND'
    )
    const raw = encodeSave(w)
    raw.state.science.RUS.progress.chips.stage = 1
    expect(() => decodeSave(raw)).toThrow('INVALID_SAVE')
    expect(() =>
      execute(w, {
        type: 'science',
        serial: 0,
        action: { kind: 'enqueue', tech: 'chips', stage: 4 },
      })
    ).toThrow()
    const unlocked = run(add(w, 'computing'), 4)
    expect(state(unlocked).progress.computing.stage).toBe(2)
    expect(missing(state(unlocked), 'chips', 0)).toEqual([])
    expect(missing(state(unlocked), 'chips', 2)).toEqual(['computing', 'materials'])
    expect(state(add(unlocked, 'chips')).queue).toEqual(['computing', 'chips'])
  })
  it('не осваивает чипы при наличии только двух базовых прототипов', () => {
    let w = run(add(start(), 'computing'), 4)
    w = issue(add(w, 'chips'), { kind: 'prioritize', tech: 'chips' })
    const stopped = run(w, 12)
    expect(state(stopped).progress.chips.stage).toBe(2)
    expect(block(stopped, 'RUS', 'chips')).toBe('prerequisites')
    expect(state(stopped).last.research).toBe(0)
    expect(missing(state(stopped), 'chips', 2)).toEqual(['computing', 'materials'])
    const save = encodeSave(stopped)
    save.state.science.RUS.progress.chips.stage = 3
    expect(() => decodeSave(save)).toThrow('INVALID_SAVE')
  })
  it('не запускает серию при нехватке мощностей даже с лицензией и деньгами', () => {
    const w = start()
    const plant = economy(w).plants.it
    plant.public = 1
    plant.private = 1
    let result = issue(add(w, 'networks'), { kind: 'license', tech: 'networks', partner: 'GBR' })
    result = run(result, 12)
    const s = state(result)
    expect(s.progress['networks']).toMatchObject({ stage: 3, paid: 0, licensor: 'GBR' })
    expect(block(result, 'RUS', 'networks')).toBe('sites')
    expect(s.last.research).toBe(0)
    expect(s.last.equipment).toBe(0)
    expect(s.queue).toEqual(['networks'])
    const forged = encodeSave(result)
    forged.state.science.RUS.progress['networks'].stage = 4
    forged.state.science.RUS.queue = []
    expect(() => decodeSave(forged)).toThrow('INVALID_SAVE')
    const ordered = execute(result, {
      type: 'orderWorks',
      serial: result.decisionSerial,
      target: 'it',
      kind: 'build',
      owner: 'public',
    })
    const built = run(ordered, 3)
    expect(economy(built).projects).toHaveLength(0)
    expect(state(built).progress['networks'].stage).toBe(3)
    expect(state(run(built, 3)).progress['networks'].stage).toBe(4)
  })
  it('разводит открытие, прототип, освоение и внедрение, меняет выпуск лишь после освоения', () => {
    let w = add(start(), 'smart-grid')
    const stages: number[] = [],
      base = economy(w).plants.energy
    let costTotal = 0,
      units = 0
    for (let i = 1; i <= 8; i++) {
      const before = w
      w = next(w)
      const s = state(w),
        b = economy(w).budget!
      costTotal += s.last.research
      units += s.last.equipment
      expect(b.research).toBe(s.last.research)
      expect(outlay(b)).toBe(w.reports.at(-1)?.spent)
      expect(economy(w).market.equipment.building).toBe(s.last.equipment)
      expect(economy(w).market.equipment.opening).toBe(economy(before).market.equipment.stock)
      expect(economy(w).plants.energy.capacity).toBe(
        (4 * (base.public + base.private) + bonus(state(before), 'capacity', 'energy')) * 3
      )
      if (i % 2 === 0) stages.push(s.progress['smart-grid'].stage)
    }
    expect(stages).toEqual([1, 2, 3, 4])
    expect(costTotal).toBe(catalog['smart-grid'].researchCost)
    expect(units).toBe(5)
    expect(state(w).history.map((h) => h.stage)).toEqual(stages)
    expect(state(w).queue).toEqual([])
    expect(next(w).science.RUS.last.research).toBe(0)
  })
  it('останавливается без оборудования и не списывает стадию дважды', () => {
    const w = run(add(start(), 'smart-grid'), 2)
    const m = economy(w).market.equipment
    m.discarded += m.stock
    m.stock = 0
    expect(block(w, 'RUS', 'smart-grid')).toBe('equipment')
    const stopped = next(w)
    expect(state(stopped).progress['smart-grid'].paid).toBe(0)
    expect(state(stopped).last.research).toBe(0)
    expect(state(next(stopped)).last.equipment).toBe(1)
  })
})
describe('Образование, обмен и управление', () => {
  it('сохраняет прогресс при приостановке и проверяет порядок команд', () => {
    const w = next(add(add(start(), 'smart-grid'), 'bio'))
    expect(() => add(w, 'bio')).toThrow()
    const promoted = issue(w, { kind: 'prioritize', tech: 'bio' })
    expect(state(promoted).queue).toEqual(['bio', 'smart-grid'])
    const stopped = issue(promoted, { kind: 'policy', funding: 0, training: 0 })
    expect(next(stopped).science.RUS.progress).toEqual(state(stopped).progress)
    const removed = issue(promoted, { kind: 'remove', tech: 'smart-grid' })
    expect(state(add(removed, 'smart-grid')).progress['smart-grid'].paid).toBe(183)
    expect(() =>
      execute(removed, { type: 'science', serial: 0, action: { kind: 'remove', tech: 'bio' } })
    ).toThrow('STALE_TURN')
    expect(() => add(execute(start(), { type: 'setPaused', paused: false }), 'bio')).toThrow()
    expect(() => issue(w, { kind: 'policy', funding: 16, training: 0 })).toThrow()
  })
  it('образование, лаборатории, финансирование, совместная работа и миграция имеют измеримый эффект', () => {
    const w = add(start(), 'bio')
    const policy = issue(w, { kind: 'policy', funding: 10, training: 60 })
    expect(rate(policy, 'RUS', 'bio')).toBeGreaterThan(rate(w, 'RUS', 'bio'))
    const joint = issue(policy, { kind: 'joint', partner: 'BRA', tech: 'bio' })
    expect(rate(joint, 'RUS', 'bio')).toBeGreaterThan(rate(policy, 'RUS', 'bio'))
    const after = run(joint, 6)
    expect(state(after).education).toBeGreaterThan(state(w).education)
    expect(state(after).labs).toBeGreaterThan(state(w).labs)
    expect(state(after).migration).toBe(1)
    expect(after.science.BRA.migration).toBe(-1)
    expect(metrics(after, 'RUS').potential).toBeGreaterThan(metrics(w, 'RUS').potential)
    expect(issuesForTeams(after)).toBeGreaterThan(issuesForTeams(w))
    function issuesForTeams(input: World) {
      return checks(input, 'RUS', 'quantum').find((row) => row.key === 'teams')!.available
    }
  })
  it('лицензия оплачивается ровно один раз из валютного резерва и не даёт готовую технологию', () => {
    const w = start()
    const ordered = issue(w, { kind: 'license', tech: 'computing', partner: 'CHN' })
    const reference = next(w),
      paid = next(ordered)
    expect(state(paid).last.license).toBe(fee('computing'))
    expect(economy(reference).fx - economy(paid).fx).toBe(fee('computing'))
    expect(paid.countries.CHN.economy.fx - reference.countries.CHN.economy.fx).toBe(
      fee('computing')
    )
    expect(state(paid).progress.computing).toEqual({ stage: 0, paid: 0, licensor: 'CHN' })
    expect(rate(paid, 'RUS', 'computing')).toBeGreaterThan(rate(reference, 'RUS', 'computing'))
    expect(economy(next(paid)).importBill).toBe(economy(next(reference)).importBill)
    expect(() => issue(paid, { kind: 'license', tech: 'computing', partner: 'CHN' })).toThrow()
    expect(dealBlock(w, 'computing', 'USA', 'license')).toBe('restricted')
    expect(() => issue(w, { kind: 'license', partner: 'USA', tech: 'computing' })).toThrow()
  })
  it('запрет останавливает действующий экспорт оборудования, снятие возвращает отгрузку', () => {
    const w = execute(start(), {
      type: 'signTrade',
      serial: 0,
      good: 'equipment',
      direction: 'export',
      quantity: 1,
      partner: 'FRA',
    })
    const off = issue(w, { kind: 'control', partner: 'FRA', restricted: true })
    expect(next(off).routes.at(-1)).toMatchObject({ shipped: 0, constraint: 'restricted' })
    expect(() =>
      execute(off, {
        type: 'signTrade',
        serial: off.decisionSerial,
        good: 'chips',
        direction: 'export',
        quantity: 1,
        partner: 'FRA',
      })
    ).toThrow()
    const on = issue(off, { kind: 'control', partner: 'FRA', restricted: false })
    expect(next(on).routes.at(-1)?.shipped).toBe(1)
    expect(next(w).routes.at(-1)?.shipped).toBe(1)
  })
  it('проходит десять лет научных решений с торговлей, казной и переносом на середине пути', () => {
    let w = start()
    w = execute(w, { type: 'strategy', serial: w.decisionSerial, strategy: 'technology' })
    w = execute(w, { type: 'delegate', serial: w.decisionSerial, mode: 'full', limit: 500 })
    w = issue(w, { kind: 'policy', funding: 7, training: 15 })
    let spent = 0,
      units = 0
    for (let i = 0; i < 120; i++) {
      const current = state(w).queue[0]
      if (current && block(w, 'RUS', current)) w = issue(w, { kind: 'remove', tech: current })
      const suggested = recommend(w)
      if (!state(w).queue.length && suggested) w = add(w, suggested)
      const before = economy(w)
      w = next(w)
      if (i === 59) w = decodeSave(JSON.parse(JSON.stringify(encodeSave(w))))
      const s = state(w),
        e = economy(w)
      spent += s.last.training + s.last.research
      units += s.last.equipment
      expect(e.budget!.research).toBe(s.last.training + s.last.research)
      expect(w.reports.at(-1)?.opening).toBe(before.treasury)
      expect(e.market.equipment.opening).toBe(before.market.equipment.stock)
      expect(e.market.equipment.building).toBeGreaterThanOrEqual(s.last.equipment)
    }
    expect(w.date).toEqual({ year: 2037, month: 1, day: 1 })
    expect(technologyIds.filter((t) => state(w).progress[t].stage === 4)).toHaveLength(11)
    expect(spent).toBe(55602)
    expect(units).toBe(68)
  }, 30000)
  it('продолжает v5 и воспроизводит долгую программу после JSON', () => {
    const science = start().science
    const legacy = { ...legacyV4.state, government: newGovernment() }
    const w = decodeSave({ version: 5, state: { ...legacy, ruleset: 'ministry-1' } })
    expect(state(w).queue).toEqual([])
    expect(science.RUS.progress).toEqual(state(w).progress)
    const active = run(add(add(w, 'computing'), 'bio'), 3)
    const save = encodeSave(active)
    expect(save.version).toBe(SAVE_VERSION)
    const final = run(active, 24)
    expect(run(decodeSave(JSON.parse(JSON.stringify(save))), 24)).toEqual(final)
    expect(countryIds.filter((id) => metrics(final, id).stages > 2)).toHaveLength(22)
  })
})
