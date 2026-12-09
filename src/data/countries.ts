import { z } from 'zod'
import data from './scenario-2027.json'

// Коды прежней редакции фиксированы также в контракте сохранений v1 и v2.
export const originalCountryIds = ['RUS', 'CHN', 'USA', 'DEU', 'IND', 'BRA'] as const
export const countryIds = [
  ...originalCountryIds,
  'FRA',
  'GBR',
  'JPN',
  'KOR',
  'TUR',
  'IDN',
  'AUS',
  'CAN',
  'MEX',
  'ZAF',
] as const
export const countryId = z.enum(countryIds)
export type CountryId = z.infer<typeof countryId>
export const dataKind = 'fictional-game-data' as const
export const amount = z.int().nonnegative()
export const indexScore = z.int().min(0).max(100)
export const regimeSchema = z.enum([
  'presidential',
  'semi-presidential',
  'parliamentary',
  'constitutional-monarchy',
  'single-party',
])
const countryDefinition = z.strictObject({
  flag: z.string().regex(/^[a-z]{2}$/),
  capitalPosition: z.tuple([z.number().min(-180).max(180), z.number().min(-85).max(85)]),
  population: amount,
  gdp: amount,
  initialTreasury: amount,
  monthlyRevenue: amount,
  monthlyExpenses: amount,
  regime: regimeSchema,
  stability: indexScore,
  energyReserve: indexScore,
  technologyPotential: indexScore,
  militaryPotential: indexScore,
  populationTargetPercent: z.int().min(50).max(150),
})

export const scenario = z
  .strictObject({
    dataKind: z.literal(dataKind),
    countries: z.record(countryId, countryDefinition),
  })
  .parse(data)
export const countries = scenario.countries
export const isCountryId = (value: unknown): value is CountryId =>
  countryId.safeParse(value).success
