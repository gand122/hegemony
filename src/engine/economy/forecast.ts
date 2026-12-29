import { countryIds } from '../../data/countries'
import { byKey } from '../../data/resources'
import { monthIndex } from '../calendar'
import type { World } from '../model'
import { planBudget } from './budget'
import { prepareCountry, progressProjects, produce } from './production'
import { researchPlan, spendEquipment } from '../science/month'
import { bonus } from '../science/rules'
import { clearTrade } from './trade'

export function openMarkets(world: World, turn: number) {
  const periods = byKey(countryIds, (id) => {
    const c = world.countries[id]
    const plan = planBudget(id, c.economy, world.seed, turn, world.domestic[id])
    researchPlan(world, id, plan)
    const period = prepareCountry(c, plan)
    spendEquipment(world, id)
    period.freightLeft = Math.floor(
      period.freightLeft * (1 + bonus(world.science[id], 'logistics') / 100)
    )
    progressProjects(c, period, turn)
    produce(c, period, world.science[id])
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
