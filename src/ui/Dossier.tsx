import {
  Activity,
  ArrowRight,
  BadgeDollarSign,
  ChartNoAxesCombined,
  FileText,
  MapPin,
  Users,
  Wallet,
} from 'lucide-react'
import { countries, type CountryId } from '../data/countries'
import type { World } from '../engine/model'
import { AtlasData, Opening } from './politics/Opening'
import { money, people, number, t } from '../i18n'

export function FlagImage({ id }: { id: CountryId }) {
  return (
    <img
      className="flag"
      alt=""
      width="31"
      height="22"
      src={import.meta.env.BASE_URL + 'flags/' + countries[id].flag + '.svg'}
    />
  )
}
export function Identity({ id, player }: { id: CountryId; player: CountryId }) {
  const c = t.countries[id]
  return (
    <div className="country-identity">
      <img
        className="country-shape"
        alt=""
        src={import.meta.env.BASE_URL + 'atlas/' + id + '.webp'}
      />
      <div className="identity-top">
        <FlagImage id={id} />
        <span className={'identity-label' + (id === player ? ' player' : '')}>
          {id === player ? t.playerCountry : t.observerCountry}
        </span>
      </div>
      <h3>{c.name}</h3>
      <p>
        <MapPin size={12} />
        {c.capital}
        <span className="mid-dot">·</span>
        {c.region}
      </p>
    </div>
  )
}
export function Dossier({ id, world, more }: { id: CountryId; world: World; more: () => void }) {
  const c = world.countries[id]
  return (
    <section className="panel dossier-panel" aria-label={t.dossier}>
      <div className="panel-head">
        <h2>
          <FileText />
          {t.dossier}
        </h2>
        <span className="iso-tag">{id}</span>
      </div>
      <Identity id={id} player={world.player} />
      <dl className="metric-list">
        <div>
          <dt>
            <Users />
            {t.population}
          </dt>
          <dd>{people(c.population)}</dd>
        </div>
        <div>
          <dt>
            <ChartNoAxesCombined />
            {t.gdp}
          </dt>
          <dd>{money(c.economy.gdp)}</dd>
        </div>
        <div>
          <dt>
            <Wallet />
            {t.treasury}
          </dt>
          <dd>{money(c.economy.treasury)}</dd>
        </div>
      </dl>
      <div className="stability">
        <div>
          <span>
            <Activity size={15} />
            {t.stability}
          </span>
          <b>
            {c.politics.stability}
            <small> / 100</small>
          </b>
        </div>
        <div
          role="meter"
          aria-label={t.stability}
          aria-valuenow={c.politics.stability}
          aria-valuemin={0}
          aria-valuemax={100}
          className="meter"
        >
          <i style={{ width: c.politics.stability + '%' }} />
        </div>
      </div>
      <div className="dossier-bottom">
        <p className="dossier-source">{t.gameData}</p>
        <button className="secondary wide" onClick={more}>
          {t.moreDossier}
          <ArrowRight size={15} />
        </button>
      </div>
    </section>
  )
}

export function Profile({ id, world }: { id: CountryId; world: World }) {
  const c = world.countries[id]
  return (
    <div className="profile">
      <Identity id={id} player={world.player} />
      <dl className="detail-list">
        {[
          [t.government, t.countries[id].government],
          [t.regime, t.regimes[c.politics.regime]],
          [t.domestic.system, t.domestic.systems[world.domestic[id].system]],
          [t.domestic.ruler, t.domestic.party[world.domestic[id].ruler]],
          [t.domestic.trust, world.domestic[id].trust + ' / 100'],
          [t.population, people(c.population)],
          [t.gdp, money(c.economy.gdp)],
          [t.treasury, money(c.economy.treasury)],
          [t.stability, c.politics.stability + ' / 100'],
          [t.energyReserve, c.resources.energyReserve + ' / 100'],
          [t.techPotential, c.technologyPotential + ' / 100'],
          [t.militaryPotential, c.militaryPotential + ' / 100'],
          [t.eco.metrics.debt, money(c.economy.debt)],
          [t.eco.metrics.unemployment, number(c.economy.unemployment / 100) + ' %'],
          ...(c.economy.budget
            ? [
                [t.eco.metrics.growth, number(c.economy.growth / 100) + ' %'],
                [t.eco.metrics.importShare, number(c.economy.importShare / 100) + ' %'],
              ]
            : []),
          [t.baseRevenue, money(countries[id].monthlyRevenue) + ' ' + t.perMonth],
          [
            t.plannedExpenses,
            money(Math.round((countries[id].monthlyExpenses * c.economy.policy.spending) / 100)) +
              ' ' +
              t.perMonth,
          ],
        ].map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <Opening id={id} />
      <AtlasData id={id} />
      <p className="data-note">
        <BadgeDollarSign size={13} />
        {t.gameData}
      </p>
    </div>
  )
}
