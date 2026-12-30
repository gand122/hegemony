import { describe, expect, it } from 'vitest'
import legacy from '../fixtures/science-v6.json'
import {
  addedIds,
  atlasSources,
  countries,
  countryIds,
  previousCountryIds,
  profile,
  type CountryId,
} from '../../src/data/countries'
import {
  groups,
  institutions,
  parties,
  playerParty,
  systems,
  type Law,
  type Party,
  type System,
} from '../../src/data/politics'
import { monthIndex } from '../../src/engine/calendar'
import { execute, type WorldState as World } from '../../src/engine/engine'
import { outlay } from '../../src/engine/economy/model'
import { decodeSave, encodeSave } from '../../src/engine/saves'
import type { Motion, PoliticalAction } from '../../src/engine/politics/model'
import { actionBlock, division } from '../../src/engine/politics/parliament'
import {
  bloc,
  groupSizes,
  influence,
  inOffice,
  opening,
  seats,
} from '../../src/engine/politics/scenario'
import { cooperation, investmentClimate, mobilization } from '../../src/engine/politics/links'

// Условные игровые сценарии. Все изменения, кроме намеренной порчи копий файлов,
// проходят через публичные команды и обычный календарь симуляции.
const start = (system?: System, player: CountryId = 'RUS') =>
  execute(null, { type: 'start', player, system, seed: 'HEGEMONY-2027' })
const politics = (w: World, action: PoliticalAction) =>
  execute(w, { type: 'politics', action, serial: w.decisionSerial })
const current = (w: World) => w.domestic[w.player]
const economy = (w: World) => w.countries[w.player].economy
function run(w: World, months = 1) {
  for (let i = 0; i < months; i++) {
    w = execute(w, { type: 'advance', expectedTurn: monthIndex(w.date) })
  }
  return w
}
const load = (w: World) => decodeSave(JSON.parse(JSON.stringify(encodeSave(w))))
const law = (law: Law, enact = true): Motion => ({ type: 'law', law, enact })
const submit = (w: World, motion: Motion) => politics(w, { kind: 'submit', motion })
const vote = (w: World, motion: Motion) => run(submit(w, motion))
const ally = (w: World, party: Party) =>
  politics(politics(w, { kind: 'negotiate', party }), { kind: 'invite', party })
const confidence = { type: 'confidence' } as const
const campaign = { kind: 'campaign', programme: 'jobs' } as const
const leave = { kind: 'dismiss', party: 'national' } as const
const total = (rows: Record<string, number>) => Object.values(rows).reduce((a, b) => a + b, 0)

describe('Стартовые условия и общество', () => {
  it('включает все 20 профилей атласа и обе прежние страны без присвоения им чужих данных', () => {
    expect(countryIds).toHaveLength(22)
    expect(countryIds.filter((id) => !profile(id))).toEqual(['MEX', 'ZAF'])
    expect(addedIds).toEqual(['TWN', 'IRN', 'ISR', 'SAU', 'POL', 'UKR'])
    expect(profile('TWN')?.grossEnergy).toBe(true)
    expect(profile('RUS')).toMatchObject({ population: 143394000, gdp: 2861156, debtRatio: 19.3 })
    for (const id of countryIds) {
      const w = start(undefined, id)
      const row = profile(id)
      if (row) {
        expect(w.countries[id].population).toBe(row.population)
        expect(economy(w).gdp).toBe(row.gdp)
        expect(economy(w).debt).toBe(Math.round((row.gdp * row.debtRatio) / 100))
        for (const v of [row.research, row.energyImports, row.exportShare, row.manufacturing]) {
          expect(atlasSources[v.source]?.title).toBeTruthy()
        }
      }
      const p = current(w)
      expect(total(p.seats)).toBe(100)
      expect(seats(p, bloc(p))).toBe(opening(id).coalition)
      const size = groupSizes(id, w.countries[id].population),
        power = influence(id, p)
      expect(total(size)).toBe(w.countries[id].population)
      expect(total(power)).toBe(100)
      expect(groups.every((g) => size[g] > 0 && power[g] > 0)).toBe(true)
      expect(power.industry).toBeGreaterThan((100 * size.industry) / w.countries[id].population)
      expect(power.finance).toBeGreaterThan((100 * size.finance) / w.countries[id].population)
      expect(run(w).player).toBe(id)
    }
    expect(new Set(countryIds.map((id) => opening(id).level))).toEqual(
      new Set(['easy', 'normal', 'hard', 'severe'])
    )
    expect(opening('CHN').resilience).toBeGreaterThan(opening('UKR').resilience)
  }, 15000)

  it('отделяет форму правления от режима и даёт режимам разные возможности и риски', () => {
    const democracy = start('democratic'),
      hybrid = start('hybrid')
    expect(democracy.countries).toEqual(hybrid.countries)
    expect(democracy.domestic.CHN).toEqual(hybrid.domestic.CHN)
    expect(opening('RUS', 'democratic').coalition).not.toBe(opening('RUS', 'hybrid').coalition)
    expect(current(vote(democracy, law('reserve'))).laws.reserve).toBe(false)
    expect(current(vote(hybrid, law('reserve'))).laws.reserve).toBe(true)
    const military = start('military'),
      technocracy = start('technocratic')
    expect(mobilization(military, 'RUS')).toBeGreaterThan(mobilization(technocracy, 'RUS'))
    expect(current(military).efficiency).toBeLessThan(current(technocracy).efficiency)
    for (const w of [military, start('authoritarian')]) {
      expect(current(w).freedoms).toBeLessThan(current(democracy).freedoms)
      expect(() => submit(w, { type: 'early' })).toThrow('INVALID_COMMAND')
    }
  })
})

describe('Политические решения и институты', () => {
  it('соблюдает паузу, очерёдность, стоимость и полномочия даже при прямой отправке команды', () => {
    const w = start()
    const unpaused = execute(w, { type: 'setPaused', paused: false })
    expect(() => politics(unpaused, campaign)).toThrow('INVALID_COMMAND')
    const waiting = submit(w, law('audit'))
    expect(() => submit(waiting, law('enterprise'))).toThrow('INVALID_COMMAND')
    expect(() =>
      execute(waiting, { type: 'politics', serial: 0, action: { kind: 'withdraw' } })
    ).toThrow('STALE_TURN')
    expect(() =>
      execute(w, { type: 'politics', serial: 0, action: { ...campaign, gain: 30 } })
    ).toThrow('INVALID_COMMAND')
    const cancelled = politics(waiting, { kind: 'withdraw' })
    expect(current(cancelled).capital).toBe(current(waiting).capital)
    expect(current(cancelled).capital).toBeLessThan(current(w).capital)
    expect(current(run(cancelled)).laws.audit).toBe(false)
    let exhausted = w
    for (let i = 0; i < 6; i++)
      exhausted = politics(exhausted, {
        kind: 'appoint',
        portfolio: 'economy',
        candidate: i % 2 ? 'manager' : 'expert',
      })
    expect(current(exhausted).capital).toBe(0)
    expect(actionBlock(exhausted, campaign)).toBe('capital')
    expect(() => politics(exhausted, campaign)).toThrow('INVALID_COMMAND')
    expect(current(run(exhausted)).capital).toBeGreaterThan(0)
  })

  it('обеспечивает поддержку фракции в обмен на закон и фиксирует срыв после шести месяцев', () => {
    const w = start()
    expect(() => politics(w, { kind: 'invite', party: 'labour' })).toThrow('INVALID_COMMAND')
    const pact = ally(w, 'labour')
    expect(current(pact).promise).toEqual({ party: 'labour', law: 'insurance', due: 6 })
    expect(() => politics(pact, { kind: 'negotiate', party: 'market' })).toThrow('INVALID_COMMAND')
    expect(division(current(pact), law('enterprise')).support.labour).toBe(
      current(pact).seats.labour
    )
    const kept = current(run(submit(pact, law('insurance')), 6))
    const broken = current(run(pact, 6))
    expect(kept.promise).toBeNull()
    expect(kept.events).toContainEqual({ type: 'promiseKept', turn: 1, party: 'labour' })
    expect(kept.coalition).toContain('labour')
    expect(broken.events).toContainEqual({ type: 'promiseBroken', turn: 6, party: 'labour' })
    expect(broken.coalition).not.toContain('labour')
    expect(kept.relations.labour).toBeGreaterThan(broken.relations.labour)
    expect(kept.trust).toBeGreaterThan(broken.trust)
  })

  it('пересчитывает голоса перед решением и при смене режима сокращает коалицию и срок', () => {
    const motion = { type: 'constitution', system: 'military' } as const
    const pending = submit(start(), motion)
    expect(division(current(pending), motion).passed).toBe(false)
    expect(current(run(pending)).system).toBe('hybrid')
    const supported = ally(pending, 'labour')
    const predicted = division(current(supported), motion)
    expect(predicted.passed).toBe(true)
    const p = current(run(load(supported)))
    expect(p.events).toContainEqual({
      type: 'division',
      turn: 1,
      motion,
      votes: predicted.votes,
      threshold: 67,
      passed: true,
    })
    expect(p.system).toBe('military')
    expect(p.nextElection).toBe(1 + institutions.military.term)
    expect(p.coalition).toEqual(['national'])
    expect(p.polarization).toBeGreaterThan(current(run(pending)).polarization)
  })

  it('назначения и реформы меняют реальные инвестиции, качество институтов и внешние связи', () => {
    const w = start(),
      control = run(w, 12)
    const expert = politics(w, { kind: 'appoint', portfolio: 'economy', candidate: 'expert' })
    expect(current(expert).efficiency).toBe(current(w).efficiency - 2)
    expect(investmentClimate(current(expert))).toBeGreaterThan(investmentClimate(current(w)))
    expect(economy(run(expert, 3)).privateCapital).toBeGreaterThan(
      economy(run(w, 3)).privateCapital
    )
    expect(economy(run(submit(w, law('enterprise')), 3)).privateCapital).toBeGreaterThan(
      economy(run(w, 3)).privateCapital
    )
    const audited = current(run(submit(w, law('audit')), 12))
    expect(audited.corruption).toBeLessThan(current(control).corruption)
    expect(audited.courts).toBeGreaterThan(current(control).courts)
    const exchange = run(submit(w, law('exchange')), 12)
    expect(current(exchange).standing).toBeGreaterThan(current(control).standing)
    expect(cooperation(exchange, 'RUS', 'CHN')).toBeGreaterThan(cooperation(control, 'RUS', 'CHN'))
    expect(current(exchange).migration).toBeGreaterThan(current(control).migration)
    const liberal = current(run(submit(w, law('liberty')), 12))
    expect(liberal.freedoms).toBeGreaterThan(current(control).freedoms)
    expect(liberal.polarization).toBeLessThan(current(control).polarization)
  })

  it('меняет доли бюджета со следующего расчёта без изменения налоговых ставок', () => {
    const w = start(),
      changed = vote(w, { type: 'budget', choice: 'capital' })
    expect(economy(changed).policy).toEqual({
      ...economy(w).policy,
      industryShare: 23,
      infrastructureShare: 10,
    })
    expect(changed.reports).toEqual(run(w).reports)
    expect(economy(run(changed)).budget!.services).toBeLessThan(economy(run(w, 2)).budget!.services)
  })

  it('удерживает страхование и резерв внутри фонда услуг и прекращает выплаты после отмены', () => {
    const w = start(),
      insurance = vote(w, law('insurance'))
    const both = vote(insurance, law('reserve'))
    expect(economy(insurance).budget?.benefits).toBe(0)
    expect(current(both).groups.retired.reason).toBe('welfare')
    expect(current(both).groups.retired.approval).toBeGreaterThan(
      current(run(w, 2)).groups.retired.approval
    )
    const repealed = vote(both, law('insurance', false)),
      b = economy(repealed).budget!
    const fund = economy(run(w, 3)).budget!.services
    expect(b.benefits).toBe(Math.floor(0.06 * fund))
    expect(b.reserve).toBe(Math.floor(0.04 * fund))
    expect(b.services + b.benefits! + b.reserve!).toBe(fund)
    expect(outlay(b)).toBe(repealed.reports.at(-1)?.spent)
    expect(mobilization(repealed, 'RUS')).toBeGreaterThan(mobilization(run(insurance, 2), 'RUS'))
    const after = run(repealed)
    expect(economy(after).budget).toMatchObject({ benefits: 0, reserve: b.reserve })
    expect(current(after).groups.industry.approval).toBeGreaterThan(
      current(after).groups.workers.approval
    )
  })
})

describe('Кризис, смена власти и оппозиция', () => {
  it('три месяца меньшинства вызывают кризис, новая коалиция предотвращает автоматический вотум', () => {
    const minority = politics(start(), leave)
    expect(current(run(minority, 2))).toMatchObject({ stressMonths: 2, crisis: 0 })
    const crisis = run(minority, 3)
    expect(current(crisis)).toMatchObject({ stressMonths: 3, crisis: 1 })
    const recovered = vote(ally(crisis, 'labour'), law('insurance'))
    expect(current(recovered)).toMatchObject({ stressMonths: 0, crisis: 0, transfers: 0 })
    expect(current(recovered).events).toContainEqual({ type: 'recovery', turn: 4 })
    const lost = run(crisis, 3)
    expect(inOffice(lost)).toBe(false)
    expect(current(lost).events).toContainEqual(
      expect.objectContaining({ type: 'division', motion: confidence, turn: 6, passed: true })
    )
    expect(current(lost).transfers).toBe(1)
  })

  it('не проводит автоматический и запрошенный вотумы дважды в одном кризисном месяце', () => {
    const critical = run(politics(start('military'), leave), 5)
    expect(current(critical).crisis).toBe(3)
    const p = current(vote(critical, confidence))
    const motions = p.events.filter(
      (e) => e.type === 'division' && e.motion.type === 'confidence' && e.turn === 6
    )
    expect(motions).toHaveLength(1)
    expect(motions[0]).toMatchObject({ passed: false })
    expect(p.nextElection).toBe(12)
    expect(p.crisis).toBe(0)
  })

  it('сохраняет государство после отставки, запрещает исполнительные решения и возвращает власть через вотум', () => {
    const w = submit(start(), law('audit'))
    const out = load(politics(w, { kind: 'resign' }))
    expect(current(out)).toMatchObject({
      ruler: 'labour',
      pending: null,
      nextElection: 60,
      transfers: 1,
    })
    expect(current(out).events.map((event) => event.type)).toEqual([
      'resignation',
      'defeat',
      'accession',
    ])
    expect(out.government.economy.mode).toBe('full')
    expect(out.routes).toEqual(w.routes)
    expect(economy(out).treasury).toEqual(economy(w).treasury)
    const policy = { type: 'setPolicy', policy: { ...economy(out).policy, incomeTax: 17 } }
    const science = { type: 'science', action: { kind: 'policy', funding: 7, training: 12 } }
    for (const command of [
      policy,
      science,
      { type: 'delegate', mode: 'manual', limit: 0 },
      { type: 'strategy', strategy: 'industry' },
    ]) {
      expect(() => execute(out, { ...command, serial: out.decisionSerial })).toThrow(
        'INVALID_COMMAND'
      )
    }
    expect(() =>
      politics(out, { kind: 'appoint', portfolio: 'justice', candidate: 'manager' })
    ).toThrow('INVALID_COMMAND')
    expect(() => submit(out, { type: 'budget', choice: 'capital' })).toThrow('INVALID_COMMAND')
    expect(() => submit(out, { type: 'constitution', system: 'democratic' })).toThrow(
      'INVALID_COMMAND'
    )
    expect(() => submit(out, confidence)).toThrow('INVALID_COMMAND')
    const waiting = run(out, 3)
    expect(waiting.science.RUS.last.research).toBeGreaterThan(0)
    expect(division(current(waiting), confidence).passed).toBe(false)
    const coalition = ally(waiting, 'national')
    expect(current(coalition).allies).toEqual(['national'])
    expect(current(coalition).coalition).not.toContain('national')
    expect(division(current(coalition), confidence).passed).toBe(true)
    const restored = vote(load(coalition), confidence)
    expect(inOffice(restored)).toBe(true)
    expect(current(restored)).toMatchObject({
      transfers: 2,
      allies: [],
      coalition: ['national'],
      promise: current(coalition).promise,
    })
    expect(restored.government.economy.mode).toBe('partial')
    const tax = execute(restored, { ...policy, serial: restored.decisionSerial })
    expect(economy(tax).policy.incomeTax).toBe(17)
    expect(current(vote(tax, law('reserve'))).promise).toBeNull()
  })

  it('допускает победу оппозиции на досрочных выборах без вотума', () => {
    const out = politics(start(), { kind: 'resign' })
    // Оппозиция проводит закон союзника, затем получает поддержку второй фракции.
    const pact = vote(ally(out, 'national'), law('reserve'))
    const negotiated = politics(pact, { kind: 'negotiate', party: 'market' })
    const early = vote(run(negotiated, 2), { type: 'early' })
    expect(current(early)).toMatchObject({ elections: 0, nextElection: 6 })
    const result = run(politics(early, campaign), 2)
    expect(current(result).lastBallot).toMatchObject({
      turn: 6,
      winner: playerParty,
      ruler: 'labour',
    })
    expect(inOffice(result)).toBe(true)
    expect(current(result).transfers).toBe(2)
    expect(
      current(result).events.some((e) => e.type === 'division' && e.motion.type === 'confidence')
    ).toBe(false)
  })

  it('воспроизводит подсчёт голосов по seed и позволяет удержать власть благодаря программе', () => {
    const before = run(start(), 50)
    const passive = run(before, 10)
    const present = (w: World) => run(politics(w, campaign), 3)
    expect(() => politics(politics(before, campaign), campaign)).toThrow('INVALID_COMMAND')
    const active = present(present(present(before)))
    const elected = run(active)
    expect(run(load(active))).toEqual(elected)
    const lost = current(passive).lastBallot!,
      won = current(elected).lastBallot!
    expect(lost.turn).toBe(60)
    expect(lost.mandate).toBeLessThan(51)
    expect(won.mandate).toBeGreaterThanOrEqual(51)
    expect(won.variation).toEqual(lost.variation)
    expect(won.oldSeats).toEqual(current(before).seats)
    expect(current(elected).momentum).toBe(0)
    expect(inOffice(passive)).toBe(false)
    expect(inOffice(elected)).toBe(true)
  }, 15000)
})

describe('Совместимость и устойчивость', () => {
  it('переносит подлинный снимок v6 без повторного бюджета и начинает политическую историю с его даты', () => {
    const w = decodeSave(legacy)
    expect(encodeSave(w).version).toBe(7)
    const old = legacy.state
    for (const id of previousCountryIds) {
      expect(w.countries[id]).toEqual(old.countries[id])
      expect(w.science[id]).toEqual(old.science[id])
    }
    for (const id of addedIds) expect(w.countries[id].economy.budget).toBeNull()
    expect(w.government).toEqual(old.government)
    expect(w.routes).toEqual(old.routes)
    expect(w.reports).toEqual(old.reports)
    expect(w.politicalStartTurn).toBe(6)
    expect(current(w)).toMatchObject({ since: 6, nextElection: 66, history: [] })
    const next = run(load(w))
    expect(next.reports.at(-1)).toMatchObject({ turn: 7, opening: economy(w).treasury })
    expect(current(next).history).toHaveLength(1)
    expect(current(next).history[0]?.turn).toBe(7)
    expect(run(w)).toEqual(next)
  })

  it('отвергает порчу структуры власти, календаря, числа мандатов и миграционного баланса', () => {
    const valid = submit(ally(run(start()), 'labour'), law('insurance'))
    const p = current(valid)
    for (const patch of [
      { seats: { ...p.seats, union: p.seats.union + 1 } },
      { coalition: ['national', 'national'] },
      { allies: ['labour'] },
      { trust: p.trust - 1 },
      { nextElection: 1 },
      { pending: { ...p.pending, due: 3 } },
      { promise: { ...p.promise, due: 1 } },
      { history: [] },
      { crisis: 2, stressMonths: 0 },
      { migration: 1 },
    ]) {
      const raw = encodeSave(valid)
      Object.assign(current(raw.state), patch)
      expect(() => decodeSave(raw)).toThrow('INVALID_SAVE')
    }
    expect(load(valid)).toEqual(valid)
  })

  it('отвергает невозможную историю в день начала политической кампании', () => {
    for (const patch of [
      { transfers: 9999 },
      { seats: { union: 83, labour: 0, market: 0, rights: 0, national: 17 } },
      { momentum: 30 },
      { promise: { party: 'national', law: 'exchange', due: 1 } },
    ]) {
      const raw = encodeSave(start())
      Object.assign(current(raw.state), patch)
      expect(() => decodeSave(raw)).toThrow('INVALID_SAVE')
    }
  })
  it('проверяет согласованность полномочий с историей кабинета и режимом делегирования', () => {
    const first = encodeSave(start())
    current(first.state).ruler = 'labour'
    expect(() => decodeSave(first)).toThrow('INVALID_SAVE')

    const out = politics(start(), { kind: 'resign' })
    const altered = encodeSave(out)
    current(altered.state).ruler = playerParty
    expect(() => decodeSave(altered)).toThrow('INVALID_SAVE')
    const manual = encodeSave(out)
    manual.state.government.economy.mode = 'manual'
    expect(() => decodeSave(manual)).toThrow('INVALID_SAVE')
  })

  it('проверяет отклонение на выборах по seed даже при сохранении итогового числа голосов', () => {
    const raw = encodeSave(run(submit(start(), { type: 'early' }), 3))
    const result = current(raw.state).lastBallot!
    const change = result.variation === 3 ? -1 : 1
    result.variation += change
    result.score -= change
    expect(result.score + result.variation).toBe(result.mandate)
    expect(() => decodeSave(raw)).toThrow('INVALID_SAVE')
  })

  it('сверяет годовой прирост и сальдо миграции по каждой стране без создания людей', () => {
    const before = run(start(), 11)
    const after = run(before)
    let net = 0,
      arrivals = 0
    for (const id of countryIds) {
      const old = before.countries[id].population
      const target = Math.round(
        (countries[id].population * countries[id].populationTargetPercent) / 100
      )
      const natural = Math.trunc((target - old) / 100)
      const migrants = after.domestic[id].migration
      expect(before.domestic[id].migration).toBe(0)
      expect(after.countries[id].population).toBe(old + natural + migrants)
      net += migrants
      arrivals += Math.max(0, migrants)
    }
    expect(arrivals).toBeGreaterThan(0)
    expect(net).toBe(0)
  })

  it.each(systems)(
    'сохраняет институты, сроки и 100 мест после десяти лет · %s',
    (system) => {
      const halfway = run(start(system), 60)
      const w = run(load(halfway), 60)
      expect(monthIndex(w.date)).toBe(120)
      expect(current(w).system).toBe(system)
      for (const id of countryIds) {
        const p = w.domestic[id]
        expect(p.elections).toBeGreaterThanOrEqual(1)
        expect(p.nextElection).toBeGreaterThan(120)
        expect(p.nextElection).toBeLessThanOrEqual(120 + institutions[p.system].term)
        expect(total(p.seats)).toBe(100)
        expect(parties.every((k) => p.seats[k] > 0)).toBe(true)
        expect(p.history).toHaveLength(id === w.player ? 36 : 1)
        const pop = w.countries[id].population,
          members = groupSizes(id, pop)
        expect(total(members)).toBe(pop)
        const opinion = groups.reduce((sum, g) => sum + members[g] * p.groups[g].approval, 0) / pop
        expect(Math.abs(opinion - p.trust)).toBeLessThan(0.501)
        expect(total(influence(id, p))).toBe(100)
        expect(p.events.length).toBeLessThanOrEqual(id === w.player ? 48 : 6)
      }
      expect(load(w)).toEqual(w)
    },
    30000
  )
})
