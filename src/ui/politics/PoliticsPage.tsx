import '../economy/economy.css'
import './politics.css'
import { useState } from 'react'
import {
  Activity,
  ArrowRight,
  BookOpenText,
  BriefcaseBusiness,
  ChartNoAxesCombined,
  CircleAlert,
  History,
  Landmark,
  ScrollText,
  Users,
  Vote,
} from 'lucide-react'
import { useSession } from '../../app/store'
import { groups, institutions, parties, playerParty, type Party } from '../../data/politics'
import { division, crisisRisks } from '../../engine/politics/parliament'
import { monthIndex } from '../../engine/calendar'
import { bloc, inOffice, seats, groupSizes } from '../../engine/politics/scenario'
import type { Motion } from '../../engine/politics/model'
import { dateLabel, t } from '../../i18n'
import { FlagImage } from '../Dossier'
import { Panel } from '../economy/shared'
import { Wiki } from '../economy/Wiki'
import { Chamber, Parliament } from './Parliament'
import { Reforms } from './Reforms'
import { Elections, Events, eventDescription } from './Elections'
import { Society } from './Society'
import { Cabinet } from './Cabinet'
import { Agenda, Bar, Change, l, type PageArgs, type Props, type Tab } from './shared'

const tabs = {
  mandate: BookOpenText,
  parliament: Landmark,
  reforms: ScrollText,
  cabinet: BriefcaseBusiness,
  society: Users,
  elections: Vote,
  events: History,
}
function guide({ world, p, turn }: Props): [string, Tab, string] {
  if (p.pending) {
    const v = division(p, p.pending.motion)
    return [
      l.votes + ' · ' + v.votes + ' / ' + v.threshold + '. ' + l.voteHint,
      'parliament',
      l.negotiate,
    ]
  }
  if (p.promise) return [l.brokenHint, 'parliament', l.negotiations]
  if (!inOffice(world)) return [l.recoverHint, 'elections', l.viewBallot]
  if (seats(p, bloc(p)) < institutions[p.system].bill) return [l.minority, 'parliament', l.more]
  if (p.nextElection - turn <= 6) return [l.upcoming, 'elections', l.viewBallot]
  if (p.trust < p.previousTrust || p.crisis)
    return [p.crisis ? l.crisisHint : l.falling, 'society', l.viewSociety]
  return [!p.laws.audit ? l.starting : l.progress, 'reforms', l.viewReforms]
}

function Mandate({ ctx, pick }: { ctx: Props; pick: (key: Party) => void }) {
  const { p, open, turn } = ctx
  const r = institutions[p.system],
    majority = seats(p, bloc(p))
  const [advice, dest, label] = guide(ctx)
  const changes = groups.filter((k) => p.groups[k].approval !== p.groups[k].before)
  const sizes = groupSizes(ctx.world.player, ctx.world.countries[ctx.world.player].population)
  const size = (k: (typeof groups)[number]) =>
    sizes[k] * Math.abs(p.groups[k].approval - p.groups[k].before)
  const trend = p.history
  return (
    <>
      <dl className="econ-kpis">
        <div>
          <dt>
            {l.trust} <Wiki topic="trust" />
          </dt>
          <dd>
            {p.trust} {trend.length > 0 && <Change n={p.trust - p.previousTrust} />}
          </dd>
          <Bar value={p.trust} />
        </div>
        <div>
          <dt>{l.legitimacy}</dt>
          <dd>{p.legitimacy}</dd>
          <Bar value={p.legitimacy} color="var(--pol-good)" />
        </div>
        <div>
          <dt>{l.polarization}</dt>
          <dd>{p.polarization}</dd>
          <Bar value={p.polarization} color="var(--pol-bad)" />
        </div>
        <div>
          <dt>
            {l.next} <Wiki topic="ballot" />
          </dt>
          <dd className="pol-date">{dateLabel(p.nextElection)}</dd>
          <small>
            {l.remaining} · {p.nextElection - turn} {l.months}
          </small>
        </div>
      </dl>
      <div className="econ-columns">
        <Panel title={l.chamber} icon={<Landmark />}>
          <Chamber
            p={p}
            select={(k) => {
              pick(k)
              open('parliament')
            }}
          />
          <div className="pol-split">
            <div>
              <small>
                {l.coalition} <Wiki topic="coalition" />
              </small>
              <strong>{majority} / 100</strong>
            </div>
            <div>
              <small>{l.majority}</small>
              <strong>{r.bill}</strong>
            </div>
            <div>
              <small>{l.opponents}</small>
              <strong>{100 - majority}</strong>
            </div>
          </div>
          {label !== l.more && (
            <button className="text-btn" onClick={() => open('parliament')}>
              {l.more}
              <ArrowRight size={14} />
            </button>
          )}
        </Panel>
        <div className="econ-stack">
          <section className="pol-tip">
            <div className="pol-kicker">
              <Activity size={16} />
              {l.priority}
            </div>
            <p>{advice}</p>
            <button className="primary" onClick={() => open(dest)}>
              {label}
              <ArrowRight size={15} />
            </button>
          </section>
          <Panel title={l.reasons} icon={<ChartNoAxesCombined />}>
            {trend.length >= 2 && (
              <figure className="pol-trend">
                <svg
                  viewBox="0 0 360 65"
                  preserveAspectRatio="none"
                  role="img"
                  aria-label={l.trustTrend}
                >
                  {[25, 50, 75].map((k) => (
                    <path
                      key={k}
                      d={'M0 ' + k * 0.65 + 'H360'}
                      stroke="var(--line)"
                      strokeDasharray="3 4"
                    />
                  ))}
                  <polyline
                    fill="none"
                    stroke="var(--gold)"
                    strokeWidth="2"
                    points={trend
                      .map(
                        ({ trust }, i) =>
                          (i * 358) / (trend.length - 1) + 1 + ',' + (64 - trust * 0.63)
                      )
                      .join(' ')}
                  />
                </svg>
                <figcaption>
                  {dateLabel(trend[0]!.turn)} · {trend[0]!.trust}
                  <span>
                    {dateLabel(turn)} · {p.trust}
                  </span>
                </figcaption>
              </figure>
            )}
            {changes.length ? (
              changes
                .sort((a, b) => size(b) - size(a))
                .slice(0, 3)
                .map((k) => {
                  const g = p.groups[k]
                  return (
                    <div key={k} className="pol-reason">
                      <div>
                        {l.groups[k]}
                        <small>{l.factors[g.reason]}</small>
                      </div>
                      <Change n={g.approval - g.before} />
                    </div>
                  )
                })
            ) : (
              <p>{trend.length ? l.trustFlat : l.reasonsHint}</p>
            )}
            {label !== l.viewSociety && (
              <button className="text-btn" onClick={() => open('society')}>
                {l.viewSociety}
                <ArrowRight size={14} />
              </button>
            )}
          </Panel>
        </div>
      </div>
      <Events ctx={ctx} compact />
    </>
  )
}

export default function PoliticsPage({ world, visit }: PageArgs) {
  const { busy, dispatch, error } = useSession()
  const p = world.domestic[world.player]
  const [tab, setTab] = useState<Tab>('mandate')
  const [draft, setDraft] = useState<Motion>({ type: 'law', law: 'audit', enact: true })
  const [active, pick] = useState<Party>(
    () => parties.find((k) => k !== playerParty && !bloc(p).includes(k)) ?? 'labour'
  )
  function open(key: Tab, motion?: Motion) {
    if (motion) setDraft(motion)
    setTab(key)
    window.scrollTo(0, 0)
  }
  const turn = monthIndex(world.date)
  const ctx: Props = {
    world,
    p,
    turn,
    visit,
    open,
    disabled: busy || !!error || !world.paused,
    send: (action) => dispatch({ type: 'politics', serial: world.decisionSerial, action }),
  }
  const office = inOffice(world)
  const risks = crisisRisks(p)
  const protectedTerm = p.transfers > 0 && turn - p.since < 12
  const outcome = p.events.filter(
    (e) =>
      e.turn === turn &&
      ['election', 'accession', 'division', 'defection', 'promiseBroken', 'promiseKept'].includes(
        e.type
      )
  )
  return (
    <div className="economy-page politics-page">
      <div className="pol-banner">
        <div>
          <FlagImage id={world.player} />
          <b>{t.countries[world.player].name}</b>
          <span>{l.systems[p.system]}</span>
        </div>
        <strong data-testid="political-role">
          {office ? l.offices.government : l.offices.opposition} · {l.party[playerParty]}
        </strong>
        <div title={l.powerHint}>
          {l.power} <b className="gold">{p.capital} / 100</b>
          <small>
            +{3 + Math.floor(p.legitimacy / 40)} {l.refresh.toLocaleLowerCase(t.locale)}
          </small>
        </div>
      </div>
      <nav className="econ-tabs" aria-label={l.nav}>
        {(Object.keys(tabs) as Tab[]).map((key) => {
          const Icon = tabs[key]
          return (
            <button
              key={key}
              aria-current={tab === key ? 'page' : undefined}
              onClick={() => open(key)}
            >
              <Icon size={16} />
              {l.tabs[key]}
            </button>
          )
        })}
        <Wiki />
      </nav>
      {!world.paused && <p className="econ-notice">{t.eco.pause}</p>}
      {!office && (
        <div className="pol-warning">
          <FlagImage id={world.player} />
          <div>
            <b>
              {l.opposition} · {l.ruler} · {l.party[p.ruler]}
            </b>
            <p>{l.noOffice}</p>
          </div>
        </div>
      )}
      {(p.stressMonths > 0 || risks.length > 0) && (
        <div className="pol-warning">
          <CircleAlert size={20} />
          <div>
            <b>
              {p.crisis ? l.crisis : l.risk} · {p.crisis || p.stressMonths} / 3
            </b>
            <p>
              {risks.length
                ? risks
                    .map((r) => l[r.key] + ' ' + r.value + (r.high ? ' ≥ ' : ' < ') + r.limit)
                    .join(' · ')
                : l.noCrisis}
            </p>
            <p>
              {protectedTerm ? l.protected : p.crisis ? l.crisisHint : l.riskHint}{' '}
              <Wiki topic="crisis" />
            </p>
          </div>
        </div>
      )}
      <Agenda ctx={ctx} detail={tab === 'reforms'} />
      {tab !== 'events' && outcome.length > 0 && (
        <div className="pol-outcome" role="status">
          {outcome.map((e, i) => (
            <div key={i}>
              <strong>{l.events[e.type]}</strong> · {eventDescription(e)}
            </div>
          ))}
        </div>
      )}
      {tab === 'mandate' && <Mandate ctx={ctx} pick={pick} />}
      {tab === 'parliament' && <Parliament ctx={ctx} active={active} select={pick} />}
      {tab === 'reforms' && <Reforms ctx={ctx} draft={draft} choose={setDraft} />}
      {tab === 'cabinet' && <Cabinet {...ctx} />}
      {tab === 'society' && <Society {...ctx} />}
      {tab === 'elections' && <Elections {...ctx} />}
      {tab === 'events' && <Events ctx={ctx} />}
      <small className="pol-disclaimer">
        {l.data} · {l.power} · {l.powerHint}
      </small>
    </div>
  )
}
