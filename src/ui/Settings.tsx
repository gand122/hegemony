import { useState, type FormEvent } from 'react'
import { ArrowRight, HardDrive, Plus } from 'lucide-react'
import { countryIds, type CountryId } from '../data/countries'
import type { World } from '../engine/model'
import { SAVE_VERSION } from '../engine/saves'
import { useSession } from '../app/store'
import { t } from '../i18n'

export function Settings({ world, done }: { world: World; done: (id: CountryId) => void }) {
  const [creating, setCreating] = useState(false)
  const [seed, setSeed] = useState(world.seed)
  const [player, setPlayer] = useState(world.player)
  const { dispatch, busy, error } = useSession()
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (await dispatch({ type: 'start', player, seed })) done(player)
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
              onChange={(e) =>
                setPlayer(countryIds.find((id) => id === e.target.value) ?? world.player)
              }
            >
              {countryIds.map((id) => (
                <option key={id} value={id}>
                  {t.countries[id].name}
                </option>
              ))}
            </select>
          </label>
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
              <dt>{t.seed}</dt>
              <dd className="mono">{world.seed}</dd>
            </div>
            <div>
              <dt>{t.turnLength}</dt>
              <dd>{t.oneMonth}</dd>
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
