import { ru } from './ru'
import { calendarAt, type GameDate } from '../engine/calendar'

// Для новой локали добавьте словарь с той же структурой и выберите его здесь.
export type Messages = typeof ru
export const t: Messages = ru
const decimal = new Intl.NumberFormat(t.locale, { maximumFractionDigits: 2 })
export const number = (value: number) => decimal.format(value)
export function money(millions: number) {
  if (Math.abs(millions) >= 1_000_000) return number(millions / 1_000_000) + ' ' + t.tln + ' $'
  if (Math.abs(millions) >= 1000) return number(millions / 1000) + ' ' + t.bln + ' $'
  return number(millions) + ' ' + t.mln + ' $'
}
export function people(value: number) {
  return value >= 1_000_000_000
    ? number(value / 1_000_000_000) + ' ' + t.bln
    : number(value / 1_000_000) + ' ' + t.mln
}
export function formatGameDate({ year, month, day }: GameDate) {
  return String(day).padStart(2, '0') + ' ' + t.months[month - 1] + ' ' + year
}
export function dateLabel(turn: number) {
  const { month, year } = calendarAt(turn)
  return t.monthNames[month - 1] + ' ' + year
}
