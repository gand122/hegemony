export const START_YEAR = 2027
export const HORIZON_YEAR = 2070

export function calendarAt(turn: number) {
  if (!Number.isSafeInteger(turn) || turn < 0) throw new RangeError('INVALID_TURN')
  return { year: START_YEAR + Math.floor(turn / 12), month: (turn % 12) + 1 }
}
