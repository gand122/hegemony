import { countries, countryIds } from '../data/countries'
import { elapsedDays, followingDay, monthIndex } from './calendar'
import { ordered, schedule, type GameEvent } from './events'
import { HISTORY_LIMIT, type WorldState } from './model'
import { supplyDelivery } from './random'
import { settleMonth } from './treasury'

function processEvent(world: WorldState, type: GameEvent['type']) {
  switch (type) {
    case 'weekly-supply': {
      const delivery = supplyDelivery(world.rng)
      world.rng = delivery.next
      for (const c of Object.values(world.countries)) {
        c.resources.energyReserve = Math.min(100, c.resources.energyReserve + delivery.units)
      }
      break
    }
    case 'monthly-budget': {
      const month = monthIndex(world.date)
      for (const id of countryIds) {
        const economy = world.countries[id].economy
        const report = settleMonth(world.seed, month, id, economy.treasury)
        economy.treasury = report.closing
        if (id === world.player) world.reports = [...world.reports, report].slice(-HISTORY_LIMIT)
      }
      break
    }
    case 'annual-population':
      for (const id of countryIds) {
        const state = world.countries[id]
        const base = countries[id]
        const target = Math.round((base.population * base.populationTargetPercent) / 100)
        state.population += Math.trunc((target - state.population) / 100)
      }
  }
}

// Контекст — приватная копия, созданная на командной границе. Один вызов всегда равен суткам.
export function applyDay(world: WorldState) {
  world.date = followingDay(world.date)
  const day = elapsedDays(world.date)
  for (const c of Object.values(world.countries)) {
    c.resources.energyReserve = Math.max(0, c.resources.energyReserve - 1)
  }

  if (world.events[0]?.dueDay !== day) return
  while (world.events[0]?.dueDay === day) {
    const event = world.events.shift()!
    processEvent(world, event.type)
    world.events.push(schedule(event.type, world.date))
  }
  world.events.sort(ordered)
}
