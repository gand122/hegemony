import type { System } from '../data/politics'
import { newPolitics } from './politics/scenario'
import { countries, countryIds, startingDebt, type CountryId } from '../data/countries'
import { START_DATE, elapsedDays, monthIndex, type GameDate } from './calendar'
import { pendingEvents } from './events'
import { RULESET, type CountryState, type WorldState } from './model'
import { initialEconomy, initialRoutesForWorld } from './economy/scenario'
import { newScience } from './science/model'
import { newGovernment } from './government/model'
import { initialSupplyRandom } from './random'

export function initialWorld(
  seed: string,
  player: CountryId,
  date: GameDate = { ...START_DATE },
  system?: System,
  legacy = false
): WorldState {
  const states = {} as Record<CountryId, CountryState>
  for (const id of countryIds) {
    const c = countries[id]
    states[id] = {
      id,
      politics: { regime: c.regime, stability: c.stability },
      economy: initialEconomy(
        id,
        c.population,
        c.initialTreasury,
        c.gdp,
        legacy ? 0 : startingDebt(id)
      ),
      population: c.population,
      resources: { energyReserve: c.energyReserve },
      technologyPotential: c.technologyPotential,
      militaryPotential: c.militaryPotential,
    }
  }
  return {
    ruleset: RULESET,
    seed,
    player,
    date,
    countries: states,
    paused: true,
    speed: 1,
    rng: initialSupplyRandom(seed, elapsedDays(date)),
    events: pendingEvents(date),
    reports: [],
    routes: initialRoutesForWorld(),
    history: [],
    economicStartTurn: monthIndex(date),
    decisionSerial: 0,
    government: newGovernment(),
    science: newScience(),
    politicalStartTurn: monthIndex(date),
    domestic: newPolitics(player, monthIndex(date), system),
  }
}
