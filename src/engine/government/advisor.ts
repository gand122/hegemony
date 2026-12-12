import { countries } from '../../data/countries'
import type { Good } from '../../data/resources'
import { bounded } from '../economy/scenario'
import { proposals } from '../economy/minister'
import { tradable } from '../economy/trade'
import type { World } from '../model'
import type { Advice } from './mandate'

// Сигналы для следующих портфелей. Это наблюдаемые условия, не готовые политические эффекты.
export function signals(w: World) {
  const e = w.countries[w.player].economy
  const services = e.budget ? e.budget.services / (countries[w.player].monthlyExpenses * 0.75) : 1
  const living = Math.round(
    bounded(35 * (1 - e.unemployment / 10000) + 30 * services + (25 * 10000) / e.cpi, 0, 100)
  )
  return {
    living,
    importShare: e.importShare,
    chipOutput: e.market.chips.produced,
    defenceOutput: e.market.defence.produced,
  }
}
type Reason =
  | 'mandate'
  | 'supplies'
  | 'deficit'
  | 'prices'
  | 'investment'
  | 'slowdown'
  | 'employment'
  | 'stable'
  | 'project'
  | 'shortage'
  | 'tax'
  | 'first'
type Action = 'trade' | 'strategy' | 'industry' | 'minister' | 'budget' | 'summary' | 'market'
export type ReportItem = Advice<Action, Reason> & { good?: Good }
export function advice(w: World) {
  const last = w.history.at(-1),
    e = w.countries[w.player].economy,
    m = w.government.economy
  const items: ReportItem[] = []
  const p = proposals(w)
  const project = e.projects.find((o) => o.status !== 'working' && o.status !== 'queued')
  if (project?.missing && tradable.includes(project.missing))
    items.push({ reason: 'supplies', good: project.missing, action: 'trade', confidence: 'medium' })
  else if (project)
    items.push({
      reason: 'project',
      action: project.status === 'budget' ? 'budget' : 'industry',
      confidence: 'high',
    })
  if (last) {
    if (p.tax) items.push({ reason: 'tax', action: 'minister', confidence: 'medium' })
    else if (last.balance < 0)
      items.push({ reason: 'deficit', action: 'budget', confidence: 'high' })
    const missing = tradable.find(
      (g) =>
        !e.market[g].stock &&
        e.market[g].demand > e.market[g].produced + e.market[g].imports + e.market[g].opening
    )
    if (missing && missing !== project?.missing)
      items.push({ reason: 'shortage', action: 'trade', good: missing, confidence: 'medium' })
    if (last.inflation > 100 && last.causes.priceEffect > 0)
      items.push({
        reason: 'prices',
        action: tradable.includes(last.causes.priceGood) ? 'trade' : 'market',
        good: last.causes.priceGood,
        confidence: 'medium',
      })
    if (last.growth < -50)
      items.push({ reason: 'slowdown', action: 'summary', confidence: 'medium' })
    if (last.unemployment > 1200)
      items.push({ reason: 'employment', action: 'budget', confidence: 'low' })
  }
  if (!m.ratified) items.push({ reason: 'mandate', action: 'strategy', confidence: 'high' })
  if (p.invest) items.push({ reason: 'investment', action: 'minister', confidence: 'medium' })
  if (!items.length)
    items.push(
      last
        ? { reason: 'stable', action: 'summary', confidence: 'medium' }
        : { reason: 'first', action: 'budget', confidence: 'high' }
    )
  return items
}
