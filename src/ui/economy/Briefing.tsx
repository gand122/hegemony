import {
  ArrowRight,
  ChartNoAxesCombined,
  ClipboardList,
  Compass,
  GraduationCap,
  Landmark,
  UserRoundCog,
} from 'lucide-react'
import type { World } from '../../engine/model'
import type { Target } from '../../engine/economy/model'
import type { Good } from '../../data/resources'
import { monthIndex } from '../../engine/calendar'
import { advice, signals, type ReportItem } from '../../engine/government/advisor'
import { money, number, t } from '../../i18n'
import { useSession } from '../../app/store'
import { downloadWorld } from '../SaveTransfer'
import { Wiki } from './Wiki'
import { percent, Panel } from './shared'
import './ministry.css'

const l = t.ministry
export type Section = 'home' | 'minister' | 'strategy' | keyof typeof t.eco.tabs
export type Visit = (tab: Section, good?: Good, target?: Target) => void
interface Props {
  world: World
  visit: Visit
}
function headline(item: ReportItem) {
  return l.reasons[item.reason][0] + (item.good ? ' · ' + t.eco.goods[item.good] : '')
}

export function CommandBrief({ world, visit }: Props) {
  const current = advice(world)[0]!
  return (
    <div className="command-brief">
      <ClipboardList size={20} />
      <span>
        <small>{l.command}</small>
        <strong>{headline(current)}</strong>
      </span>
      <button className="brief-link" onClick={() => visit(current.action, current.good)}>
        {l.actions[current.action]}
        <ArrowRight size={15} />
      </button>
      <div className="brief-tools">
        <button onClick={() => visit('home')}>
          <Landmark size={16} />
          {l.title}
        </button>
        <Wiki />
      </div>
    </div>
  )
}

export function Tutorial({
  world,
  visit,
  section,
  overview,
}: { section: Section | null; overview: boolean } & Props) {
  const { busy, error, dispatch } = useSession()
  const step = world.government.tutorial.step
  const disabled = busy || !!error || !world.paused
  async function run(action: 'begin' | 'indicators' | 'skip' | 'observe' | 'review' | 'save') {
    const ok = await dispatch({ type: 'lesson', serial: world.decisionSerial, action })
    if (!ok) return
    if (action === 'begin' || action === 'observe') visit('home')
    if (action === 'save') downloadWorld(useSession.getState().world!)
  }
  if (step === 'offer' || step === 'done' || step === 'skipped') {
    if (!overview && section !== 'home') return null
    return (
      <div className="guide-offer">
        <GraduationCap size={17} />
        {step === 'done' ? l.complete : l.guide}
        <button className="brief-link" disabled={disabled} onClick={() => void run('begin')}>
          {step === 'offer' ? l.start : l.replay}
        </button>
        {step === 'offer' && (
          <button className="text-btn" disabled={disabled} onClick={() => void run('skip')}>
            {l.skip}
          </button>
        )}
      </div>
    )
  }
  const [title, body, label] = l.lesson[step]
  const target =
    step === 'strategy'
      ? 'strategy'
      : step === 'budget'
        ? 'budget'
        : step === 'delegate'
          ? 'minister'
          : 'home'
  const form = step === 'strategy' || step === 'budget' || step === 'delegate'
  const follow = async () => {
    if (form || ((step === 'review' || step === 'indicators') && section !== 'home')) visit(target)
    else if (step === 'time') {
      if (await dispatch({ type: 'advance', expectedTurn: monthIndex(world.date) }))
        visit('strategy')
    } else await run(step)
  }
  return (
    <div className="guide-active">
      <div>
        <p className="eyebrow">{l.guide}</p>
        <strong>{title}</strong>
        <p>{world.paused ? body : l.pause}</p>
      </div>
      <div className="ministry-actions">
        {(!form || section !== target) && (
          <button className="secondary" disabled={disabled} onClick={() => void follow()}>
            {step === 'review' && section !== 'home'
              ? l.review
              : step === 'indicators' && section !== 'home'
                ? l.home
                : label}
          </button>
        )}
        <button className="text-btn" disabled={disabled} onClick={() => void run('skip')}>
          {l.skip}
        </button>
      </div>
    </div>
  )
}

function Decision({ item, visit }: { item: ReportItem; visit: Visit }) {
  return (
    <article className="decision">
      <h3>{headline(item)}</h3>
      <p>{l.reasons[item.reason][1]}</p>
      <small>
        {l.uncertainty} · {l.confidence[item.confidence]}
      </small>
      <button className="brief-link" onClick={() => visit(item.action, item.good)}>
        {l.actions[item.action]}
        <ArrowRight size={15} />
      </button>
    </article>
  )
}
export function MinistryHome({ world, visit }: Props) {
  const m = world.government.economy,
    e = world.countries[world.player].economy,
    last = world.history.at(-1),
    s = signals(world)
  const { before, step } = world.government.tutorial
  const [first, ...rest] = advice(world)
  const values = {
    growth: last ? percent(e.growth) : '—',
    inflation: last ? percent(e.inflation) : '—',
    balance: last ? money(last.balance) : '—',
    debt: money(e.debt),
    unemployment: percent(e.unemployment),
    living: s.living + ' / 100',
  }
  const casual = world.government.level === 'casual'
  return (
    <>
      <dl className="national-stats">
        {(Object.keys(values) as (keyof typeof values)[]).map((k) => (
          <div key={k}>
            <dt>
              {l.indicators[k]}
              <Wiki topic={k} />
            </dt>
            <dd>{values[k]}</dd>
          </div>
        ))}
      </dl>
      <div className="ministry-grid">
        <Panel title={l.report} icon={<ClipboardList />}>
          {step === 'review' && before && (
            <div className="review-result">
              <span>{l.analysis}</span>
              <p>
                {t.eco.metrics.gdp} · {money(before.gdp)} → {money(e.gdp)}
              </p>
              <p>
                {t.eco.metrics.treasury} · {money(before.treasury)} → {money(e.treasury)}
              </p>
              <p>
                {t.eco.metrics.unemployment} · {percent(before.unemployment)} →{' '}
                {percent(e.unemployment)}
              </p>
              <small>{l.fact}</small>
            </div>
          )}
          {last && (
            <div className="cause-note">
              <span>
                {l.trend} · {money(last.causes.industry + last.causes.services)}
              </span>
              <p>
                {l.industry} {money(last.causes.industry)} · {l.services}{' '}
                {money(last.causes.services)} · {l.jobs} {number(last.causes.jobs)}
              </p>
              {last.causes.priceEffect !== 0 && (
                <p>
                  {l.price} «{t.eco.goods[last.causes.priceGood]}» (
                  {number(last.causes.priceEffect / 100)} {t.eco.pp})
                </p>
              )}
            </div>
          )}
          <Decision item={first!} visit={visit} />
          {rest.length > 0 && (
            <details className="econ-details" open={casual}>
              <summary>
                {l.other} · {rest.length}
              </summary>
              {rest.map((item) => (
                <Decision key={item.reason} item={item} visit={visit} />
              ))}
            </details>
          )}
          <button className="secondary" onClick={() => visit('summary')}>
            <ChartNoAxesCombined size={16} />
            {t.eco.trends}
          </button>
        </Panel>
        <div className="econ-stack">
          <Panel title={l.plan} icon={<Compass />}>
            <div className="mandate-card">
              <h3>
                {l.strategies[m.strategy][0]}
                <Wiki topic="strategy" />
              </h3>
              <p>{m.ratified ? l.strategies[m.strategy][1] : l.unconfirmed}</p>
              <button className="brief-link" onClick={() => visit('strategy')}>
                {l.change}
                <ArrowRight size={15} />
              </button>
            </div>
            <div className="mandate-card">
              <h3>
                <UserRoundCog size={17} />
                {l.modes[m.mode]}
                <Wiki topic="minister" />
              </h3>
              <p>{l.powers[m.mode]}</p>
              <button className="brief-link" onClick={() => visit('minister')}>
                {l.manage}
                <ArrowRight size={15} />
              </button>
            </div>
          </Panel>
        </div>
      </div>
    </>
  )
}
