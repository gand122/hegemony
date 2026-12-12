import { countryIds } from '../../data/countries'
import { byKey } from '../../data/resources'
import { monthIndex } from '../calendar'
import type { World } from '../model'
import { planBudget } from './budget'
import { prepareCountry, progressProjects, produce } from './production'
import { clearTrade } from './trade'

export function openMarkets(world: World, turn: number) {
  const periods = byKey(countryIds, (id) => {
    const c = world.countries[id]
    const period = prepareCountry(c, planBudget(id, c.economy, world.seed, turn))
    progressProjects(c, period, turn)
    produce(c, period)
    return period
  })
  clearTrade(world, periods)

  return periods
}
// Прогноз на копии без изменения мировых часов и недельных резервов.
export function forecast(world: World) {
  const copy = structuredClone(world)
  return { copy, periods: openMarkets(copy, monthIndex(world.date) + 1) }
}
