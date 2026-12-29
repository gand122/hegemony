import { ChartNoAxesColumn, BookOpen } from 'lucide-react'
import { profile, atlasSources, isCountryId, type CountryId } from '../../data/countries'
import { starts, type System } from '../../data/politics'
import { opening } from '../../engine/politics/scenario'
import { t, money, number } from '../../i18n'
import './context.css'

const l = t.domestic
type Start = ReturnType<typeof opening>
export function Level({ level }: { level: Start['level'] }) {
  return (
    <span className={'start-level ' + level}>
      <ChartNoAxesColumn size={15} />
      {l.difficulty} · {l.levels[level]}
    </span>
  )
}
export function Opening({ id, system = starts[id].system }: { id: CountryId; system?: System }) {
  const { level, resilience, factors, initialTrust, coalition } = opening(id, system)
  const keys = (Object.keys(factors) as (keyof Start['factors'])[]).sort(
    (a, b) => factors[b] - factors[a]
  )
  return (
    <div className="start-preview">
      <div>
        <Level level={level} />
        <b title={l.resilience}>{resilience} / 100</b>
      </div>
      <div>
        {l.trust}
        <strong>{initialTrust} / 100</strong>
      </div>
      <div>
        {l.coalitionCount}
        <strong>{coalition} / 100</strong>
      </div>
      <div>
        {l.strongest}
        <strong>{l.conditions[keys[0]!]}</strong>
      </div>
      <div>
        {l.weakest}
        <strong>{l.conditions[keys[keys.length - 1]!]}</strong>
      </div>
      <details>
        <summary>
          {l.resilience} · {l.systems[system]}
        </summary>
        <p>{l.difficultyHelp}</p>
        {keys.map((key) => (
          <div key={key}>
            {l.conditions[key]}
            <strong>{factors[key]}</strong>
          </div>
        ))}
        <p>{profile(id) ? l.source : l.conditional}</p>
      </details>
    </div>
  )
}
type Origin = { value: number; period: number | string; status: string; source: string }
function evidence(row: Origin) {
  return (
    number(row.value) +
    ' % · ' +
    row.period +
    ' · ' +
    (row.status === 'published' ? l.published : l.estimate)
  )
}
export function AtlasData({ id }: { id: CountryId }) {
  const a = profile(id)
  if (!a) return <p className="form-hint">{l.conditional}</p>
  const pct = (n: number) => number(n) + ' %'
  const stats = [
    [t.population, number(a.population)],
    [t.gdp, money(a.gdp)],
    [l.initialDebt, pct(a.debtRatio)],
    [l.growth, pct(a.growth)],
    [l.inflation, pct(a.inflation)],
    [l.balance, pct(a.balance)],
    [l.outlook, pct(a.outlook)],
    [l.age, number(a.medianAge) + ' ' + l.years],
    [l.factory, evidence(a.manufacturing)],
    [l.research, evidence(a.research)],
    [a.grossEnergy ? l.gross : l.energy, evidence(a.energyImports)],
    [
      l.flow,
      (isCountryId(a.market) ? t.countries[a.market].name : a.market) +
        ' · ' +
        evidence(a.exportShare),
    ],
  ] as const
  const refs = [
    'LP',
    'NGDPD',
    'GGXWDG_NGDP',
    'NGDP_RPCH',
    'PCPIPCH',
    'GGXCNL_NGDP',
    'UN',
    a.manufacturing.source,
    a.research.source,
    a.energyImports.source,
    a.exportShare.source,
  ]
  return (
    <details className="start-data">
      <summary>
        <BookOpen size={15} />
        {l.statistics}
      </summary>
      <p>{l.source}</p>
      <dl className="detail-list">
        {stats.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {a.grossEnergy && <p>{l.grossNote}</p>}
      <p>{l.note}</p>
      <details>
        <summary>{l.sources}</summary>
        <ul>
          {[...new Set(refs)].map((key) => (
            <li key={key}>
              {atlasSources[key]?.title} · {atlasSources[key]?.edition}
            </li>
          ))}
        </ul>
      </details>
    </details>
  )
}
