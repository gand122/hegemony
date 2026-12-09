import seedrandom from 'seedrandom'
import { countries, type CountryId } from '../data/countries'
import type { Report } from './model'

// Каждый модуль и страна получают собственный поток. Порядок обхода стран не влияет на результат.
export function baseReceipts(seed: string, turn: number, id: CountryId) {
  const rng = seedrandom(JSON.stringify(['foundation-1', seed, turn, id, 'treasury']))
  const basisPoints = 9800 + Math.floor(rng() * 401)
  return Math.floor((countries[id].monthlyRevenue * basisPoints) / 10000)
}

export function settleMonth(seed: string, turn: number, id: CountryId, opening: number): Report {
  const income = baseReceipts(seed, turn, id)
  const available = opening + income
  // Результат с потерей точности нельзя превращать в допустимый остаток округлением.
  if (!Number.isSafeInteger(available)) throw new RangeError('RESOURCE_OVERFLOW')
  const spent = Math.min(available, countries[id].monthlyExpenses)
  return { turn, opening, income, spent, closing: available - spent }
}
