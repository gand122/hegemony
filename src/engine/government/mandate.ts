import type { Mandate } from './model'

// Общий протокол. Портфель задаёт кандидатов, их оценку и предметные ограничения.
export interface Proposal<T> {
  action: T
  utility: number
  risk: 'routine' | 'investment' | 'strategic'
}
export function rank<T>(options: Proposal<T>[]) {
  return options
    .filter((o) => Number.isFinite(o.utility) && o.utility > 0)
    .sort((a, b) => b.utility - a.utility)
}
export function authority(mandate: Mandate, risk: Proposal<unknown>['risk']) {
  if (mandate.mode === 'manual') return 'disabled'
  if (risk === 'strategic' || (risk === 'investment' && mandate.mode === 'partial'))
    return 'approval'
  return 'automatic'
}
export interface Advice<Action, Reason> {
  reason: Reason
  action: Action
  confidence: 'high' | 'medium' | 'low'
}
