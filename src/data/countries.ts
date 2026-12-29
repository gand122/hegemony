import { z } from 'zod'
import data from './scenario-2027.json'
import atlas from './atlas-2027.json'

// Коды прежней редакции фиксированы также в контракте сохранений v1 и v2.
export const originalCountryIds = ['RUS', 'CHN', 'USA', 'DEU', 'IND', 'BRA'] as const
export const previousCountryIds = [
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
export const addedIds = ['TWN', 'IRN', 'ISR', 'SAU', 'POL', 'UKR'] as const
export const countryIds = [...previousCountryIds, ...addedIds] as const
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
  'religious-republic',
  'absolute-monarchy',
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

// Historical estimates and forecasts stay separate. Country names and the constitution
// are independent of the playable, fictional distribution of political power.
export function profile(id: CountryId) {
  return id === 'MEX' || id === 'ZAF' ? null : atlas.rows[id]
}
export const atlasSources: Record<string, { title: string; edition: string }> = atlas.references
export function startingDebt(id: CountryId) {
  const raw = profile(id)
  return raw ? Math.round((raw.gdp * raw.debtRatio) / 100) : 0
}
function country(id: CountryId) {
  const base = data.countries[id]
  const raw = profile(id)
  if (!raw) return base
  const v = raw.scores
  return {
    ...base,
    population: raw.population,
    gdp: raw.gdp,
    militaryPotential: v.military,
    technologyPotential: Math.round(0.55 * v.application + 0.25 * v.precision + 0.2 * v.research),
    energyReserve: Math.round(30 + 0.55 * v.energy),
  }
}
export const scenario = z
  .strictObject({
    dataKind: z.literal(dataKind),
    countries: z.record(countryId, countryDefinition),
  })
  .parse({
    dataKind: data.dataKind,
    countries: Object.fromEntries(countryIds.map((id) => [id, country(id)])),
  })
export const countries = scenario.countries
export const isCountryId = (value: unknown): value is CountryId =>
  countryId.safeParse(value).success
