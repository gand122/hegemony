import { z } from 'zod'

// Условные игровые данные сценария 2027, денежные величины в миллионах долларов.
export const dataKind = 'fictional-game-data' as const
export const countryIds = ['RUS', 'CHN', 'USA', 'DEU', 'IND', 'BRA'] as const
export const countryId = z.enum(countryIds)
export type CountryId = z.infer<typeof countryId>
export const amount = z.int().nonnegative()
const countryDefinition = z.strictObject({
  flag: z.string().regex(/^[a-z]{2}$/),
  capitalPosition: z.tuple([z.number().min(-180).max(180), z.number().min(-85).max(85)]),
  population: amount,
  gdp: amount,
  initialTreasury: amount,
  monthlyRevenue: amount,
  monthlyExpenses: amount,
  stability: z.int().min(0).max(100),
})
export const scenario = z
  .strictObject({
    dataKind: z.literal(dataKind),
    countries: z.record(countryId, countryDefinition),
  })
  .parse({
    dataKind,
    countries: {
      RUS: {
        flag: 'ru',
        capitalPosition: [37.62, 55.75],
        population: 146200000,
        gdp: 2240000,
        initialTreasury: 186400,
        monthlyRevenue: 24500,
        monthlyExpenses: 23100,
        stability: 68,
      },
      CHN: {
        flag: 'cn',
        capitalPosition: [116.41, 39.9],
        population: 1402000000,
        gdp: 17900000,
        initialTreasury: 762000,
        monthlyRevenue: 235000,
        monthlyExpenses: 229000,
        stability: 76,
      },
      USA: {
        flag: 'us',
        capitalPosition: [-77.04, 38.91],
        population: 342000000,
        gdp: 28100000,
        initialTreasury: 596000,
        monthlyRevenue: 420000,
        monthlyExpenses: 425000,
        stability: 63,
      },
      DEU: {
        flag: 'de',
        capitalPosition: [13.41, 52.52],
        population: 83600000,
        gdp: 4550000,
        initialTreasury: 218000,
        monthlyRevenue: 68700,
        monthlyExpenses: 67900,
        stability: 74,
      },
      IND: {
        flag: 'in',
        capitalPosition: [77.21, 28.61],
        population: 1440000000,
        gdp: 3900000,
        initialTreasury: 162000,
        monthlyRevenue: 41800,
        monthlyExpenses: 41000,
        stability: 62,
      },
      BRA: {
        flag: 'br',
        capitalPosition: [-47.88, -15.79],
        population: 216000000,
        gdp: 2170000,
        initialTreasury: 104500,
        monthlyRevenue: 28200,
        monthlyExpenses: 28700,
        stability: 59,
      },
    },
  })
export const countries = scenario.countries
export const isCountryId = (value: unknown): value is CountryId =>
  countryId.safeParse(value).success
