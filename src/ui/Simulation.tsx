import { useState } from 'react'
import { Clock3, Layers3, ListOrdered, Pause, Play, StepForward } from 'lucide-react'
import { useSession } from '../app/store'
import { countryIds, type CountryId } from '../data/countries'
import { elapsedDays } from '../engine/calendar'
import type { WorldState } from '../engine/model'
import { SAVE_VERSION } from '../engine/saves'
import { money, number, t } from '../i18n'
import { SaveTransfer } from './SaveTransfer'

export function Simulation({ world, onImported }: { world: WorldState; onImported: () => void }) {
  const { busy, dispatch, error } = useSession()
  const [inspect, setInspect] = useState<CountryId | null>(null)
  const id = inspect ?? world.player
  const c = world.countries[id]
  const today = elapsedDays(world.date)
  const blocked = busy || !!error
  return (
    <div className="sim-grid">
      <section className="panel">
        <div className="panel-head">
          <h2>
            <Clock3 />
            {t.clockControls}
          </h2>
          <span className="status-tag" data-testid="clock-state">
            {world.paused ? t.paused : t.running}
          </span>
        </div>
        <div className="simulation-body">
          <div className="sim-actions">
            <button
              className="primary"
              disabled={blocked}
              onClick={() => void dispatch({ type: 'setPaused', paused: !world.paused })}
            >
              {world.paused ? <Play size={15} /> : <Pause size={15} />}{' '}
              {world.paused ? t.runClock : t.pauseClock}
            </button>
            <button
              className="secondary"
              disabled={blocked || !world.paused}
              onClick={() => void dispatch({ type: 'stepDay', expectedDay: today })}
            >
              <StepForward size={15} />
              {t.stepDay}
            </button>
          </div>
          <fieldset className="sim-speed">
            <legend>{t.speed}</legend>
            {([1, 2, 4] as const).map((s) => (
              <button
                key={s}
                className="secondary"
                aria-pressed={world.speed === s}
                disabled={blocked}
                onClick={() => void dispatch({ type: 'setSpeed', speed: s })}
              >
                {s}×
              </button>
            ))}
          </fieldset>
          <p className="form-hint">{t.speedHint}</p>
        </div>
      </section>
      <section className="panel">
        <div className="panel-head">
          <h2>
            <ListOrdered />
            {t.pendingEvents}
          </h2>
        </div>
        <ol className="sim-events">
          {world.events.map((e) => (
            <li key={e.type}>
              <strong>{t.eventTypes[e.type]}</strong>
              <span>
                {t.inDays} {number(e.dueDay - today)} {t.daysShort}
              </span>
            </li>
          ))}
        </ol>
      </section>
      <section className="panel">
        <div className="panel-head">
          <h2>
            <Layers3 />
            {t.stateInspection}
          </h2>
        </div>
        <div className="simulation-body">
          <label className="sim-country">
            {t.directory}
            <select
              value={id}
              onChange={(e) =>
                setInspect(countryIds.find((iso) => iso === e.target.value) ?? world.player)
              }
            >
              {countryIds.map((iso) => (
                <option key={iso} value={iso}>
                  {t.countries[iso].name} · {iso}
                </option>
              ))}
            </select>
          </label>
          <dl className="detail-list">
            {[
              [t.regime, t.regimes[c.politics.regime]],
              [t.domestic.system, t.domestic.systems[world.domestic[id].system]],
              [t.domestic.ruler, t.domestic.party[world.domestic[id].ruler]],
              [t.domestic.trust, world.domestic[id].trust + ' / 100'],
              [t.stability, c.politics.stability + ' / 100'],
              [t.gdp, money(c.economy.gdp)],
              [t.treasury, money(c.economy.treasury)],
              [t.population, number(c.population)],
              [t.energyReserve, c.resources.energyReserve + ' / 100'],
              [t.techPotential, c.technologyPotential + ' / 100'],
              [t.militaryPotential, c.militaryPotential + ' / 100'],
            ].map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <p className="data-note">{t.gameData}</p>
        </div>
      </section>
      <div className="sim-files">
        <SaveTransfer
          world={world}
          onImported={() => {
            setInspect(null)
            onImported()
          }}
        />
        <section className="panel">
          <div className="panel-head">
            <h2>{t.worldSnapshot}</h2>
          </div>
          <dl className="detail-list simulation-body">
            <div>
              <dt>{t.seed}</dt>
              <dd className="mono">{world.seed}</dd>
            </div>
            <div>
              <dt>{t.ruleset}</dt>
              <dd>{world.ruleset}</dd>
            </div>
            <div>
              <dt>{t.saveFormat}</dt>
              <dd>v{SAVE_VERSION}</dd>
            </div>
            <div>
              <dt>{t.randomStream}</dt>
              <dd className="mono">
                {[world.rng.x, world.rng.y, world.rng.z, world.rng.w]
                  .map((n) => (n >>> 0).toString(16).padStart(8, '0'))
                  .join(' ')}
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  )
}
