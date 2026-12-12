import type { Good } from './resources'
import type { Sector } from './industries'

// Условные игровые приоритеты. Доли и потолок расходов в процентах.
function plan(
  target: Sector | 'infrastructure',
  inputs: Good[],
  spending: number,
  industryShare: number,
  infrastructureShare: number
) {
  return { target, inputs, allocation: { spending, industryShare, infrastructureShare } }
}
export const strategies = {
  balanced: plan('infrastructure', ['food', 'equipment', 'electricity'], 100, 15, 10),
  technology: plan('microelectronics', ['rareEarths', 'copper', 'lithium', 'chips'], 106, 21, 10),
  industry: plan('machinery', ['steel', 'electronics', 'equipment'], 110, 24, 12),
  military: plan('defence', ['equipment', 'steel', 'electronics'], 112, 26, 10),
  exports: plan('transport', ['oil', 'equipment', 'electricity'], 103, 16, 17),
  energy: plan('energy', ['gas', 'coal', 'uranium'], 104, 20, 12),
  welfare: plan('agriculture', ['food', 'chemicals', 'electricity'], 108, 13, 9),
  stability: plan('infrastructure', ['food', 'electricity'], 89, 15, 10),
}
export type Strategy = keyof typeof strategies
export const strategyIds = Object.keys(strategies) as Strategy[]
