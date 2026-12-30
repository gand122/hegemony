import { useState, type FormEvent } from 'react'
import { ArrowRight, HardDrive, Plus } from 'lucide-react'
import { countryIds, type CountryId } from '../data/countries'
import type { World } from '../engine/model'
import { starts, systems } from '../data/politics'
import { Opening } from './politics/Opening'
import { SAVE_VERSION } from '../engine/saves'
import { useSession } from '../app/store'
import { t } from '../i18n'

export function Settings({
  world,
  done,
  initialPlayer,
}: {
  world: World
  done: (id: CountryId) => void
  initialPlayer: CountryId | undefined
}) {
  const [creating, setCreating] = useState(!!initialPlayer)
  const [seed, setSeed] = useState(world.seed)
  const [player, setPlayer] = useState(initialPlayer ?? world.player)
  const [system, setSystem] = useState(starts[player].system)
  const { dispatch, busy, error } = useSession()
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (await dispatch({ type: 'start', player, seed, system })) done(player)
  }
  return (
    <div className="dialog-content">
      {creating ? (
        <form onSubmit={submit} className="campaign-form">
          <h3>{t.newCampaign}</h3>
          <label>
            {t.playerCountry}
            <select
              value={player}
              onChange={(e) => {
                const id = countryIds.find((id) => id === e.target.value) ?? world.player
                setPlayer(id)
                setSystem(starts[id].system)
              }}
            >
              {countryIds.map((id) => (
                <option key={id} value={id}>
                  {t.countries[id].name}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t.domestic.system}
            <select
              value={system}
              onChange={(e) =>
                setSystem(systems.find((k) => k === e.target.value) ?? starts[player].system)
              }
            >
              {systems.map((k) => (
                <option key={k} value={k}>
                  {t.domestic.systems[k]}
                </option>
              ))}
            </select>
          </label>
          <p className="form-hint">
            {t.domestic.systemInfo} {t.domestic.systemNotes[system]}
          </p>
          <Opening id={player} system={system} />
          <label>
            {t.seed}
            <input
              value={seed}
              minLength={1}
              maxLength={96}
              required
              onChange={(e) => setSeed(e.target.value)}
            />
          </label>
          <p className="form-hint">{t.seedHint}</p>
          <p className="replace-note">{t.replaceSave}</p>
          {error && <p role="alert">{t.errors[error]}</p>}
          <div className="form-actions">
            <button type="button" className="secondary" onClick={() => setCreating(false)}>
              {t.cancel}
            </button>
            <button className="primary" type="submit" disabled={busy || !!error || !seed.trim()}>
              {t.start}
              <ArrowRight size={15} />
            </button>
          </div>
        </form>
      ) : (
        <>
          <h3 className="form-caption">{t.currentCampaign}</h3>
          <dl className="detail-list">
            <div>
              <dt>{t.playerCountry}</dt>
              <dd>{t.countries[world.player].name}</dd>
            </div>
            <div>
              <dt>{t.domestic.system}</dt>
              <dd>{t.domestic.systems[world.domestic[world.player].system]}</dd>
            </div>
            <div>
              <dt>{t.seed}</dt>
              <dd className="mono">{world.seed}</dd>
            </div>
            <div>
              <dt>{t.turnLength}</dt>
              <dd>{t.oneDay}</dd>
            </div>
            <div>
              <dt>{t.saveFormat}</dt>
              <dd>v{SAVE_VERSION}</dd>
            </div>
            <div>
              <dt>{t.ruleset}</dt>
              <dd className="mono">{world.ruleset}</dd>
            </div>
          </dl>
          <p className="data-note">
            <HardDrive size={14} />
            {t.saved} · IndexedDB
          </p>
          <button className="secondary wide" onClick={() => setCreating(true)}>
            <Plus size={15} />
            {t.newCampaign}
          </button>
        </>
      )}
    </div>
  )
}
