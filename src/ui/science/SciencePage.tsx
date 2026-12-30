import '../economy/economy.css'
import { inOffice } from '../../engine/politics/scenario'
import './science.css'
import { useState } from 'react'
import {
  ArrowRight,
  ArrowUp,
  BookOpenCheck,
  ChartNoAxesColumn,
  ChevronRight,
  FlaskConical,
  Globe,
  GraduationCap,
  History,
  Landmark,
  ListOrdered,
  Network,
  SlidersHorizontal,
} from 'lucide-react'
import { useSession } from '../../app/store'
import { money, t, dateLabel } from '../../i18n'
import { countryIds, type CountryId } from '../../data/countries'
import { catalog, technologyIds, type Tech } from '../../data/technologies'
import {
  metrics,
  forecastLimit,
  recommend,
  cost,
  limit,
  fundingPlan,
} from '../../engine/science/rules'
import { planBudget } from '../../engine/economy/budget'
import { monthIndex } from '../../engine/calendar'
import { FlagImage } from '../Dossier'
import { Ledger, Panel } from '../economy/shared'
import { Wiki } from '../economy/Wiki'
import { Graph } from './Graph'
import { Partners, Ranking } from './Relations'
import { l, type Tab, type Props, obstruction } from './shared'
const nav = {
  tree: Network,
  queue: ListOrdered,
  funding: SlidersHorizontal,
  partners: Globe,
  ranking: ChartNoAxesColumn,
}
export default function SciencePage({ world, visit }: Pick<Props, 'world' | 'visit'>) {
  const { busy, dispatch, error } = useSession()
  const id = world.player,
    s = world.science[id]
  const active = s.queue[0],
    suggested = active ?? recommend(world)
  const [tab, setTab] = useState<Tab>('tree')
  const [selected, choose] = useState<Tech>(suggested ?? 'smart-grid')
  const [partner, pick] = useState<CountryId>(countryIds.find((other) => other !== id)!)
  function open(next: Tab) {
    setTab(next)
    window.scrollTo(0, 0)
  }
  const props: Props = {
    world,
    selected,
    choose,
    open,
    visit,
    disabled: !inOffice(world) || busy || !world.paused || !!error,
    send: (action) => dispatch({ type: 'science', serial: world.decisionSerial, action }),
  }
  const problem = active && obstruction(world, active)
  return (
    <div className="lab-page">
      <div className="lab-status">
        <div>
          <FlagImage id={id} />
          <b>{t.countries[id].name}</b>
          <button onClick={() => open('ranking')}>
            {l.potential} <strong>{metrics(world, id).potential} / 100</strong>
          </button>
        </div>
        <button onClick={() => open('funding')}>
          {l.monthLimit} <strong>{money(forecastLimit(world, id))}</strong>
        </button>
        <small>{t.eco.sources}</small>
      </div>
      <nav className="econ-tabs" aria-label={l.nav}>
        {(Object.keys(nav) as Tab[]).map((key) => {
          const Icon = nav[key]
          return (
            <button
              key={key}
              aria-current={tab === key ? 'page' : undefined}
              onClick={() => open(key)}
            >
              <Icon size={16} />
              {l.tabs[key]}
              {key === 'queue' && <small>{s.queue.length}</small>}
            </button>
          )
        })}
        <Wiki />
      </nav>
      {!world.paused && <p className="econ-notice">{t.eco.pause}</p>}
      {tab === 'tree' && (
        <>
          <div className="science-agenda">
            {active ? <FlaskConical /> : <BookOpenCheck />}
            <span>
              <small>{active ? (problem ? l.paused : l.current) : l.recommended}</small>
              <b>{suggested ? l.names[suggested] : l.noAction}</b>
            </span>
            <p>
              {active
                ? problem
                  ? l.reasons[problem]
                  : l.stage[s.progress[active].stage + 1] +
                    ' · ' +
                    money(s.progress[active].paid) +
                    ' / ' +
                    money(cost(active, s.progress[active].stage))
                : suggested
                  ? t.eco.sectors[catalog[suggested].industry] +
                    ' · ' +
                    l.stage[s.progress[suggested].stage] +
                    ' · ' +
                    l.total.toLocaleLowerCase(t.locale) +
                    ' ' +
                    money(catalog[suggested].researchCost) +
                    ' · ' +
                    l.successors +
                    ' ' +
                    technologyIds.filter((t) => catalog[t].prerequisites.includes(suggested)).length
                  : l.advice}
            </p>
            {suggested && (
              <button
                className="brief-link"
                onClick={() => {
                  choose(suggested)
                  if (selected === suggested)
                    document.getElementById('program-info')?.scrollIntoView({ block: 'nearest' })
                }}
              >
                {l.detailsLink}
                <ArrowRight size={14} />
              </button>
            )}
          </div>
          <Graph {...props} />
        </>
      )}
      {tab === 'queue' && <Queue {...props} />}
      {tab === 'funding' && <Funding {...props} />}
      {tab === 'partners' && <Partners {...props} partner={partner} pick={pick} />}
      {tab === 'ranking' && <Ranking {...props} partner={partner} pick={pick} />}
    </div>
  )
}

function Queue({ world: w, disabled, send, choose, open }: Props) {
  const s = w.science[w.player]
  return (
    <div className="econ-columns">
      <Panel title={l.tabs.queue + ' · ' + s.queue.length + ' / 6'} icon={<ListOrdered />}>
        <p>{s.queue.length ? l.retained : l.empty}</p>
        {s.queue.map((tech, i) => {
          const p = s.progress[tech],
            problem = obstruction(w, tech)
          return (
            <article className="science-order" key={tech}>
              <button
                className="brief-link"
                onClick={() => {
                  choose(tech)
                  open('tree')
                }}
              >
                {i + 1}. {l.names[tech]}
                <ChevronRight size={16} />
              </button>
              <div className="science-row">
                <span>{l.stage[p.stage + 1]}</span>
                <b>
                  {money(p.paid)} / {money(cost(tech, p.stage))}
                </b>
              </div>
              <progress value={p.paid} max={cost(tech, p.stage)} />
              {problem && <p className="lab-warning">{l.reasons[problem]}</p>}
              <div className="ministry-actions">
                {i > 0 && (
                  <button
                    className="secondary"
                    disabled={disabled}
                    onClick={() => void send({ kind: 'prioritize', tech })}
                  >
                    <ArrowUp size={14} />
                    {l.first}
                  </button>
                )}
                <button
                  className="text-btn"
                  disabled={disabled}
                  onClick={() => void send({ kind: 'remove', tech })}
                >
                  {l.remove}
                </button>
              </div>
            </article>
          )
        })}
        <button className="secondary" onClick={() => open('tree')}>
          {l.tabs.tree}
          <ArrowRight size={14} />
        </button>
      </Panel>
      <Panel title={l.journal} icon={<History />}>
        {!s.history.length && <p>{l.journalEmpty}</p>}
        <div className="journal-science">
          {s.history
            .slice()
            .reverse()
            .map(({ turn, stage, tech }) => (
              <button
                key={turn}
                onClick={() => {
                  choose(tech)
                  open('tree')
                }}
              >
                <small>{dateLabel(turn - 1)}</small>
                <b>{l.names[tech]}</b>
                <span>{l.stage[stage]}</span>
              </button>
            ))}
        </div>
      </Panel>
    </div>
  )
}
function Funding({ world: w, send, disabled, visit }: Props) {
  const id = w.player,
    s = w.science[id],
    e = w.countries[id].economy
  const [funding, setFunding] = useState(s.funding),
    [training, setTraining] = useState(s.training)
  const draft = { ...s, funding, training }
  const services = planBudget(id, e, w.seed, monthIndex(w.date) + 1, w.domestic[id]).b.services
  const ceiling = limit(services, draft)
  const preview = fundingPlan(
    { ...w, science: { ...w.science, [id]: draft } },
    id,
    ceiling,
    s.queue[0] ?? null
  )
  return (
    <div className="econ-columns">
      <Panel title={l.fund} icon={<Landmark />}>
        <div className="lab-range">
          <label>
            {l.funding}
            <output>{funding} %</output>
            <input
              aria-label={l.funding}
              type="range"
              min={0}
              max={15}
              value={funding}
              onChange={(ev) => setFunding(ev.target.valueAsNumber)}
            />
          </label>
          <label>
            {l.training}
            <output>{training} %</output>
            <input
              aria-label={l.training}
              type="range"
              min={0}
              max={80}
              step={5}
              value={training}
              onChange={(ev) => setTraining(ev.target.valueAsNumber)}
            />
          </label>
        </div>
        <p>{l.fundTip}</p>
        <h3>{l.foreseen}</h3>
        <Ledger
          rows={[
            [l.limit, money(ceiling)],
            [l.researchCost, money(preview.research)],
            [l.trainingCost, money(preview.training)],
            [l.unused, money(services - preview.research - preview.training)],
          ]}
        />
        <button
          className="primary"
          disabled={disabled || (s.funding === funding && s.training === training)}
          onClick={() => void send({ kind: 'policy', funding, training })}
        >
          {l.approve}
        </button>
        <button className="text-btn" onClick={() => visit('budget')}>
          {l.budget}
          <ArrowRight size={14} />
        </button>
      </Panel>
      <div className="econ-stack">
        <Panel title={l.supply} icon={<GraduationCap />}>
          <Ledger
            rows={[
              [l.potential, metrics(w, id).potential + ' / 100'],
              [l.education, s.education + ' / 100'],
              [l.labels.labs, s.labs + ' / 10'],
              [l.labels.teams, metrics(w, id).teams],
              [l.migration, s.migration],
            ]}
          />
          <h3>
            {l.trainingProgress} <Wiki topic="education" />
          </h3>
          <progress
            value={s.education === 100 && s.labs === 10 ? 100 : s.trainingProgress}
            max="100"
            aria-label={l.trainingProgress}
          />
          <p>
            {l.trainingTip} {l.mobility}
          </p>
        </Panel>
        <Panel title={l.actual} icon={<FlaskConical />}>
          <Ledger
            rows={[
              [l.researchCost, money(s.last.research)],
              [l.trainingCost, money(s.last.training)],
              [l.labels.equipment, s.last.equipment],
            ]}
          />
        </Panel>
      </div>
    </div>
  )
}
