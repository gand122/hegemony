import './economy.css'
import { useState } from 'react'
import { Activity, Factory, Handshake, Layers3, Landmark } from 'lucide-react'
import { useSession } from '../../app/store'
import { dateLabel, t } from '../../i18n'
import type { World } from '../../engine/model'
import { FlagImage } from '../Dossier'
import { Summary } from './Summary'
import { BudgetPanel } from './BudgetPanel'
import { IndustryPanel } from './IndustryPanel'
import { Markets } from './Markets'
import { TradePanel } from './TradePanel'
import type { EconomicProps } from './shared'

const tabs = {
  summary: Activity,
  budget: Landmark,
  industry: Factory,
  market: Layers3,
  trade: Handshake,
}
export default function EconomyPage({ world, ledger }: { world: World; ledger: () => void }) {
  const [tab, setTab] = useState<keyof typeof tabs>('summary')
  const [feedback, setFeedback] = useState('')
  const { busy, error, dispatch } = useSession()
  const last = world.history.at(-1)
  const props: EconomicProps = {
    world,
    disabled: busy || !!error || !world.paused,
    decide: async (cmd) => {
      const ok = await dispatch({ ...cmd, serial: world.decisionSerial })
      setFeedback(ok ? t.eco.saved : '')
      return ok
    },
  }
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
      <nav className="econ-tabs" aria-label={t.economy}>
        {(Object.keys(tabs) as (keyof typeof tabs)[]).map((id) => {
          const Icon = tabs[id]
          return (
            <button
              key={id}
              type="button"
              aria-current={tab === id ? 'page' : undefined}
              onClick={() => {
                setTab(id)
                setFeedback('')
              }}
            >
              <Icon size={16} />
              {t.eco.tabs[id]}
            </button>
          )
        })}
      </nav>
      {!world.paused && <p className="econ-notice">{t.eco.pause}</p>}
      {feedback && (
        <p className="econ-notice" role="status">
          {feedback}
        </p>
      )}
      {tab === 'summary' && <Summary world={world} />}
      {tab === 'budget' && <BudgetPanel {...props} ledger={ledger} />}
      {tab === 'industry' && <IndustryPanel {...props} />}
      {tab === 'market' && <Markets world={world} />}
      {tab === 'trade' && <TradePanel {...props} />}
    </div>
  )
}
