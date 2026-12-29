import { useState } from 'react'
import { ArrowUpRight, MapPin, Search } from 'lucide-react'
import { countryIds, type CountryId } from '../data/countries'
import type { World } from '../engine/model'
import { t, money, people } from '../i18n'
import { opening } from '../engine/politics/scenario'
import { Level } from './politics/Opening'
import { FlagImage } from './Dossier'

export function Directory({ world, inspect }: { world: World; inspect: (id: CountryId) => void }) {
  const [query, setQuery] = useState('')
  const [level, setLevel] = useState('')
  const ids = countryIds.filter(
    (id) =>
      (!level || opening(id).level === level) &&
      (id + ' ' + t.countries[id].name + ' ' + t.countries[id].capital)
        .toLocaleLowerCase(t.locale)
        .includes(query.trim().toLocaleLowerCase(t.locale))
  )
  return (
    <section>
      <div className="directory-tools">
        <label className="search-box">
          <Search size={16} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={t.search}
            placeholder={t.search}
          />
        </label>
        <select
          className="start-filter"
          aria-label={t.domestic.difficulty}
          value={level}
          onChange={(e) => setLevel(e.target.value)}
        >
          <option value="">{t.domestic.all}</option>
          {Object.entries(t.domestic.levels).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <span>
          {t.countriesCount} · {ids.length}
        </span>
      </div>
      <div className="directory-grid">
        {ids.map((id) => (
          <button key={id} className="directory-card" onClick={() => inspect(id)}>
            <div className="directory-top">
              <FlagImage id={id} />
              <span>{id}</span>
              <ArrowUpRight size={16} />
            </div>
            <h2>{t.countries[id].name}</h2>
            <Level level={opening(id).level} />
            <p>
              <MapPin size={13} />
              {t.countries[id].capital} · {t.countries[id].region}
            </p>
            <dl>
              <div>
                <dt>{t.population}</dt>
                <dd>{people(world.countries[id].population)}</dd>
              </div>
              <div>
                <dt>{t.treasury}</dt>
                <dd>{money(world.countries[id].economy.treasury)}</dd>
              </div>
            </dl>
            {world.player === id && <span className="directory-player">{t.playerCountry}</span>}
          </button>
        ))}
      </div>
      {ids.length === 0 && <p className="empty-note">{t.noMatches}</p>}
    </section>
  )
}
