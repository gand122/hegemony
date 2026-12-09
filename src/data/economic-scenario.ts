import type { CountryId } from './countries'
import type { Sector } from './industries'
import type { Good } from './resources'

// Все числа и специализации этого сценария — условные балансировочные значения. Первые две отрасли получают больше исходных мощностей, третья — меньше.
export const specialities: Record<CountryId, [Sector, Sector, Sector]> = {
  RUS: ['mining', 'energy', 'microelectronics'],
  USA: ['it', 'agriculture', 'mining'],
  CHN: ['machinery', 'microelectronics', 'agriculture'],
  DEU: ['machinery', 'chemicals', 'mining'],
  IND: ['it', 'agriculture', 'energy'],
  BRA: ['agriculture', 'mining', 'microelectronics'],
  FRA: ['energy', 'agriculture', 'mining'],
  GBR: ['it', 'transport', 'metallurgy'],
  JPN: ['robotics', 'machinery', 'mining'],
  KOR: ['microelectronics', 'robotics', 'agriculture'],
  TUR: ['metallurgy', 'transport', 'microelectronics'],
  IDN: ['mining', 'agriculture', 'machinery'],
  AUS: ['mining', 'energy', 'machinery'],
  CAN: ['mining', 'energy', 'microelectronics'],
  MEX: ['machinery', 'mining', 'it'],
  ZAF: ['mining', 'metallurgy', 'microelectronics'],
}
// Выпуск отдельных ископаемых за цикл добычи; ноль означает отсутствие промышленной добычи.
export const deposits: Partial<Record<CountryId, Partial<Record<Good, number>>>> = {
  RUS: { gas: 6, oil: 5, lithium: 1 },
  CHN: { rareEarths: 4, iron: 7 },
  JPN: { iron: 1, uranium: 0, oil: 1 },
  KOR: { rareEarths: 0, iron: 2 },
  DEU: { uranium: 0, gas: 1 },
  AUS: { iron: 9, lithium: 4, uranium: 3 },
  BRA: { iron: 8 },
  CAN: { oil: 6, uranium: 3 },
}
export const initialRoutes: [CountryId, CountryId, Good, number][] = [
  ['CAN', 'USA', 'oil', 8],
  ['AUS', 'JPN', 'iron', 6],
  ['BRA', 'CHN', 'food', 8],
  ['RUS', 'IND', 'gas', 6],
  ['KOR', 'DEU', 'electronics', 4],
  ['IDN', 'GBR', 'coal', 5],
  ['ZAF', 'FRA', 'copper', 4],
  ['MEX', 'TUR', 'oil', 3],
  ['CHN', 'KOR', 'rareEarths', 8],
  ['CAN', 'DEU', 'uranium', 6],
]
