import { countries, countryIds } from '../../data/countries'
import { goods, type Good } from '../../data/resources'
import { strategies } from '../../data/strategies'
import { monthIndex } from '../calendar'
import type { GameCommand } from '../commands'
import { GameError } from '../errors'
import type { World } from '../model'
import { defaultsByLevel, type Entry, type Task } from '../government/model'
import { authority, rank, type Proposal } from '../government/mandate'
import { references, requirements } from './scenario'
import { commission, projectBlock } from './works'
import { tradable, quote, ship, type Periods } from './trade'
import { planBudget } from './budget'

function record(w: World, entry: Entry) {
  const log = w.government.economy.log
  log.push(entry)
  if (log.length > 48) log.shift()
}

type Need = { good: Good; quantity: number; reason: 'construction' | 'priority' | 'reserve' }
export function needs(w: World) {
  const m = w.government.economy,
    e = w.countries[w.player].economy
  if (!m.limit || authority(m, 'routine') !== 'automatic' || m.skip.includes('supply')) return []
  const candidates: Proposal<Need>[] = []
  for (const good of tradable) {
    const stock = e.market[good].stock
    const priority = strategies[m.strategy].inputs.includes(good)
    const blocked = e.projects.some((p) => p.missing === good)
    const buffer = goods[good][2] * references[w.player].cycles
    const target = Math.ceil(buffer * (priority ? 1 : 0.5))
    if (stock >= target && !blocked) continue
    const quantity = Math.min(40, Math.max(1, target - stock))
    candidates.push({
      risk: 'routine',
      action: {
        good,
        quantity,
        reason: blocked ? 'construction' : priority ? 'priority' : 'reserve',
      },
      utility:
        (blocked ? 500 : 0) +
        (priority ? 100 : 0) +
        (100 * quantity) / target +
        (good === 'food' || good === 'electricity' ? 50 : 0),
    })
  }
  return rank(candidates)
}

export function executePurchases(
  w: World,
  periods: Periods,
  turn: number,
  orders: ReturnType<typeof needs>
) {
  const m = w.government.economy,
    e = w.countries[w.player].economy
  let remaining = m.limit,
    purchased = 0,
    unavailable = false
  for (const {
    action: { good, quantity, reason },
  } of orders) {
    if (purchased >= 3 || !remaining) break
    // Не вытесняем ручные договоры, не покупаем назад только что экспортированный товар.
    const market = e.market[good]
    if (market.exports) continue
    const available = Math.max(0, market.stock - periods[w.player].household[good])
    const target = Math.ceil(
      goods[good][2] * references[w.player].cycles * (reason === 'reserve' ? 0.5 : 1)
    )
    const gap = Math.min(quantity, Math.max(0, target - available))
    if (!gap) continue
    const options = countryIds
      .filter((id) => id !== w.player)
      .map((seller) => {
        const route = { seller, buyer: w.player, good }
        const { price, capacity } = quote(w, periods, route)
        const lots = Math.min(gap, capacity, Math.floor(remaining / price))
        return {
          risk: 'routine' as const,
          action: { ...route, quantity: lots },
          utility: lots / price,
        }
      })
    const best = rank(options)[0]
    if (!best) {
      if (!purchased && !unavailable) record(w, { type: 'unavailable', turn, good })
      unavailable = true
      continue
    }
    const route = { ...best.action, shipped: 0, price: 0, constraint: 'new' as const }
    ship(w, periods, route)
    const cost = route.shipped * route.price
    remaining -= cost
    purchased++
    record(w, {
      type: 'supply',
      turn,
      good,
      quantity: route.shipped,
      cost,
      seller: route.seller,
      reason,
      limit: m.limit,
    })
  }
}

export function proposals(w: World, turn = monthIndex(w.date)) {
  const m = w.government.economy,
    id = w.player,
    e = w.countries[id].economy
  const target = strategies[m.strategy].target
  const cost = requirements(id, target, 'build').cash
  const budget = planBudget(id, e, w.seed, turn + 1, w.domestic[id])
  const envelope = target === 'infrastructure' ? budget.infrastructure : budget.industry
  const invest =
    authority(m, 'investment') !== 'disabled' &&
    m.ratified &&
    !m.skip.includes('invest') &&
    turn + Number(m.mode === 'full') >= m.nextInvestment &&
    !e.projects.length &&
    !projectBlock(w, target, 'public', 'build') &&
    cost <= envelope &&
    e.treasury >= countries[id].monthlyExpenses * 2 &&
    (m.strategy !== 'stability' || e.debt <= (e.bondBase ?? 0))
  const tax =
    authority(m, 'strategic') === 'approval' &&
    !m.skip.includes('tax') &&
    e.debt > 0 &&
    (w.history.at(-1)?.balance ?? 0) < 0 &&
    e.policy.incomeTax < 50
  return { invest, tax, target, rate: Math.min(50, e.policy.incomeTax + 3), cost }
}

function invest(w: World, turn: number, approved: boolean) {
  const m = w.government.economy,
    target = strategies[m.strategy].target
  commission(w, { target, owner: 'public', kind: 'build' })
  m.nextInvestment = turn + 12
  record(w, { type: 'invest', turn, target, strategy: m.strategy, approved })
}
export function manageInvestment(w: World, turn: number) {
  const m = w.government.economy
  if (authority(m, 'investment') === 'automatic' && proposals(w).invest) {
    invest(w, turn, false)
    w.decisionSerial++
  }
}
function resolve(w: World, task: Task, approve: boolean, turn: number) {
  const m = w.government.economy,
    e = w.countries[w.player].economy
  const p = proposals(w)
  if (turn !== monthIndex(w.date) || !(task === 'supply' ? needs(w).length : p[task]))
    throw new GameError('INVALID_COMMAND')
  if (!approve) {
    m.skip.push(task)
    if (task === 'invest') m.nextInvestment = turn + 12
    record(w, { type: 'cancel', turn, task })
  } else if (task === 'invest' && authority(m, 'investment') === 'approval') invest(w, turn, true)
  else if (task === 'tax') {
    e.policy.incomeTax = p.rate
    m.skip.push('tax')
    record(w, { type: 'tax', turn, rate: p.rate })
  } else throw new GameError('INVALID_COMMAND')
}

export function govern(
  w: World,
  cmd: Extract<GameCommand, { type: 'strategy' | 'management' | 'delegate' | 'resolve' }>
) {
  const m = w.government.economy
  switch (cmd.type) {
    case 'management':
      w.government.level = cmd.level
      m.mode = defaultsByLevel[cmd.level]
      break
    case 'delegate':
      m.mode = cmd.mode
      m.limit = cmd.limit
      break
    case 'strategy':
      m.strategy = cmd.strategy
      m.ratified = true
      Object.assign(w.countries[w.player].economy.policy, strategies[cmd.strategy].allocation)
      break
    case 'resolve':
      resolve(w, cmd.task, cmd.approve, cmd.turn)
  }
}
