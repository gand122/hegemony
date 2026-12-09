import { z } from 'zod'

export const START_YEAR = 2027
export const HORIZON_YEAR = 2070
export interface GameDate {
  year: number
  month: number
  day: number
}
export const START_DATE: Readonly<GameDate> = { year: START_YEAR, month: 1, day: 1 }

function leap(year: number) {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
}
const lengths = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const
const monthOffsets = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334] as const
export function daysInMonth(year: number, month: number) {
  return month === 2 && leap(year) ? 29 : lengths[month - 1]!
}
function leapYearsBefore(year: number) {
  const fullYears = year - 1
  return Math.floor(fullYears / 4) - Math.floor(fullYears / 100) + Math.floor(fullYears / 400)
}
export function elapsedDays({ year, month, day }: GameDate) {
  return (
    (year - START_YEAR) * 365 +
    (leapYearsBefore(year) - leapYearsBefore(START_YEAR)) +
    monthOffsets[month - 1]! +
    (month > 2 && leap(year) ? 1 : 0) +
    day -
    1
  )
}
export const gameDateSchema = z
  .strictObject({
    year: z.int().min(START_YEAR),
    month: z.int().min(1).max(12),
    day: z.int().min(1).max(31),
  })
  .refine(
    (date) =>
      date.day <= daysInMonth(date.year, date.month) &&
      Number.isSafeInteger(elapsedDays({ year: date.year + 1, month: 1, day: 1 }) + 7)
  )

export function followingDay(date: GameDate): GameDate {
  if (date.day < daysInMonth(date.year, date.month)) return { ...date, day: date.day + 1 }
  if (date.month < 12) return { year: date.year, month: date.month + 1, day: 1 }
  return { year: date.year + 1, month: 1, day: 1 }
}
export function monthIndex(date: Pick<GameDate, 'year' | 'month'>) {
  return (date.year - START_YEAR) * 12 + date.month - 1
}
// Индексы существующего финансового журнала остаются месячными.
export function calendarAt(turn: number) {
  if (!Number.isSafeInteger(turn) || turn < 0) throw new RangeError('INVALID_TURN')
  return { year: START_YEAR + Math.floor(turn / 12), month: (turn % 12) + 1 }
}
