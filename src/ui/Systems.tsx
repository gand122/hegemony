import {
  Landmark,
  Handshake,
  Vote,
  Microscope,
  Shield,
  Radar,
  Users,
  Fuel,
  Orbit,
  LockKeyhole,
  ArrowUpRight,
  Boxes,
  ChevronRight,
} from 'lucide-react'
import { t } from '../i18n'
export const systemIcons = {
  economy: Landmark,
  diplomacy: Handshake,
  politics: Vote,
  science: Microscope,
  military: Shield,
  intelligence: Radar,
  society: Users,
  resources: Fuel,
  world: Orbit,
}
export type SystemId = keyof typeof systemIcons
const firstSystems = ['economy', 'diplomacy', 'politics', 'science'] as const

export function Systems({
  all,
  finances,
  politics,
  science,
}: {
  all: () => void
  finances: () => void
  politics: () => void
  science: () => void
}) {
  return (
    <section className="systems-section">
      <div className="section-title">
        <h2>
          <Boxes />
          {t.stateSystems}
        </h2>
        <button className="text-btn" onClick={all}>
          {t.allSystems}
          <ChevronRight size={14} />
        </button>
      </div>
      <div className="systems-grid">
        {firstSystems.map((id) => {
          const Icon = systemIcons[id]
          const content = (
            <>
              <span className={'module-icon ' + id}>
                <Icon size={20} />
              </span>
              <span className="module-copy">
                <strong>{t.systems[id].name}</strong>
                <small>{t.systems[id].short}</small>
              </span>
              {id !== 'diplomacy' ? (
                <ArrowUpRight className="module-end" size={15} />
              ) : (
                <LockKeyhole className="module-end" size={13} aria-label={t.unavailable}>
                  <title>{t.unavailable}</title>
                </LockKeyhole>
              )}
            </>
          )
          return id !== 'diplomacy' ? (
            <button
              className="module-card available"
              key={id}
              onClick={id === 'politics' ? politics : id === 'science' ? science : finances}
            >
              {content}
            </button>
          ) : (
            <div
              className="module-card"
              key={id}
              title={t.unavailable}
              aria-label={t.systems[id].name + ' · ' + t.unavailable}
            >
              {content}
            </div>
          )
        })}
      </div>
      <p className="locked-note">
        <LockKeyhole size={12} />
        {t.lockedSystems}
      </p>
    </section>
  )
}

export function SystemCatalog() {
  const active: Partial<Record<SystemId, string>> = {
    economy: t.eco.tabs.industry,
    science: t.science,
    politics: t.politics,
    society: t.domestic.tabs.society,
    resources: t.eco.tabs.market,
  }
  return (
    <div className="system-list">
      {(Object.keys(systemIcons) as SystemId[]).map((id) => {
        const Icon = systemIcons[id]
        return (
          <article key={id}>
            <span className={'module-icon ' + id}>
              <Icon size={19} />
            </span>
            <div>
              <h3>{t.systems[id].name}</h3>
              <p>{t.systems[id].detail}</p>
            </div>
            <span className={'status-tag ' + (active[id] ? 'gold' : '')}>
              {active[id] ?? t.unavailable}
            </span>
          </article>
        )
      })}
    </div>
  )
}
