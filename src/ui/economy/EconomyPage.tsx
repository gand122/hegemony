import './economy.css'
import { inOffice } from '../../engine/politics/scenario'
import { useState } from 'react'
import {
  Activity,
  Factory,
  Handshake,
  Layers3,
  Landmark,
  Compass,
  UserRoundCog,
  SlidersHorizontal,
  LayoutDashboard,
  ChevronDown,
} from 'lucide-react'
import { useSession } from '../../app/store'
import { dateLabel, t } from '../../i18n'
import type { World } from '../../engine/model'
import type { Target } from '../../engine/economy/model'
import type { Good } from '../../data/resources'
import { FlagImage } from '../Dossier'
import { Summary } from './Summary'
import { BudgetPanel } from './BudgetPanel'
import { IndustryPanel } from './IndustryPanel'
import { Markets } from './Markets'
import { TradePanel } from './TradePanel'
import { type EconomicProps } from './shared'
import { MinistryHome, type Section, type Visit } from './Briefing'
import { Strategy, Cabinet } from './Cabinet'
import { Wiki } from './Wiki'

const primary = { home: LayoutDashboard, strategy: Compass, minister: UserRoundCog }
const tabs = {
  summary: Activity,
  budget: Landmark,
  industry: Factory,
  market: Layers3,
  trade: Handshake,
}
const icons = { ...primary, ...tabs }
const labels = { ...t.ministry, ...t.eco.tabs }
const topics = {
  summary: 'growth',
  budget: 'budget',
  industry: 'industry',
  market: 'market',
  trade: 'trade',
} as const
export default function EconomyPage({
  world,
  ledger,
  tab,
  good,
  target,
  visit,
}: {
  world: World
  ledger: () => void
  tab: Section
  good: Good | undefined
  target: Target | undefined
  visit: Visit
}) {
  const [expanded, expand] = useState(world.government.level === 'expert')
  const [feedback, setFeedback] = useState('')
  const { busy, error, dispatch } = useSession()
  const last = world.history.at(-1),
    l = t.ministry
  const props: EconomicProps = {
    world,
    disabled: !inOffice(world) || busy || !!error || !world.paused,
    decide: async (cmd) => {
      if (!inOffice(world) || busy || !!error || !world.paused) return false
      const ok = await dispatch({ ...cmd, serial: world.decisionSerial })
      setFeedback(ok ? t.eco.saved : '')
      if (ok && cmd.type === 'management') expand(cmd.level === 'expert')
      if (ok && cmd.type === 'setPolicy' && world.government.tutorial.step === 'budget')
        visit('minister')
      if (
        ok &&
        cmd.type === 'delegate' &&
        cmd.mode !== 'manual' &&
        world.government.tutorial.step === 'delegate'
      )
        visit('home')
      return ok
    },
  }
  function button(id: Section) {
    const Icon = icons[id]
    return (
      <button
        key={id}
        type="button"
        aria-current={tab === id ? 'page' : undefined}
        onClick={() => {
          visit(id)
          setFeedback('')
        }}
      >
        <Icon size={16} />
        {labels[id]}
      </button>
    )
  }
  const show = expanded || tab in tabs
  return (
    <div className="economy-page">
      <div className="econ-context">
        <span>
          <FlagImage id={world.player} />
          <b>{t.countries[world.player].name}</b>
          <span>
            {last
              ? t.eco.month + ' ' + dateLabel(last.turn - 1).toLocaleLowerCase(t.locale)
              : t.eco.baseline}
          </span>
        </span>
        <small>{t.eco.sources}</small>
      </div>
      <nav className="econ-tabs ministry-tabs" aria-label={t.economy}>
        {(Object.keys(primary) as Section[]).map(button)}
        <button
          aria-expanded={show}
          onClick={() => {
            if (show && tab in tabs) visit('home')
            expand(!show)
          }}
        >
          <SlidersHorizontal size={16} />
          {l.details}
          <ChevronDown size={14} />
        </button>
        <Wiki />
        {show && (
          <div className="subtabs">
            {(Object.keys(tabs) as Section[]).map(button)}
            {tab in topics && <Wiki topic={topics[tab as keyof typeof topics]} />}
          </div>
        )}
      </nav>
      {!world.paused && <p className="econ-notice">{t.eco.pause}</p>}
      {feedback && (
        <p className="econ-notice" role="status">
          {feedback}
        </p>
      )}
      {tab === 'home' && <MinistryHome world={world} visit={visit} />}
      {tab === 'strategy' && <Strategy {...props} visit={visit} />}
      {tab === 'minister' && <Cabinet {...props} />}
      {tab === 'summary' && <Summary world={world} />}
      {tab === 'budget' && <BudgetPanel {...props} ledger={ledger} />}
      {tab === 'industry' && <IndustryPanel {...props} initial={target} />}
      {tab === 'market' && <Markets world={world} initial={good} />}
      {tab === 'trade' && <TradePanel {...props} initial={good} />}
    </div>
  )
}
