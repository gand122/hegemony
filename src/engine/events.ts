import { z } from 'zod'
import { amount } from '../data/countries'
import { daysInMonth, elapsedDays, type GameDate } from './calendar'

// Порядок фаз при совпадении дат также входит в правила симуляции.
const phases = ['weekly-supply', 'monthly-budget', 'annual-population'] as const
export const eventSchema = z.strictObject({ type: z.enum(phases), dueDay: amount })
export type GameEvent = z.infer<typeof eventSchema>

export function ordered(a: GameEvent, b: GameEvent) {
  return a.dueDay - b.dueDay || phases.indexOf(a.type) - phases.indexOf(b.type)
}
export function schedule(type: GameEvent['type'], date: GameDate): GameEvent {
  const today = elapsedDays(date)
  switch (type) {
    case 'weekly-supply':
      return { type, dueDay: today + 7 - (today % 7) }
    case 'monthly-budget':
      return { type, dueDay: today + daysInMonth(date.year, date.month) - date.day + 1 }
    case 'annual-population':
      return { type, dueDay: elapsedDays({ year: date.year + 1, month: 1, day: 1 }) }
  }
}
export function pendingEvents(date: GameDate) {
  return phases.map((type) => schedule(type, date)).sort(ordered)
}
