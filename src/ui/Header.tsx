import {
  BookOpen,
  Flag,
  Gauge,
  Vote,
  Microscope,
  Landmark,
  LayoutDashboard,
  Settings2,
} from 'lucide-react'
import { t } from '../i18n'

export type Page =
  | 'overview'
  | 'economy'
  | 'politics'
  | 'science'
  | 'directory'
  | 'journal'
  | 'simulation'
export function Header({
  page,
  navigate,
  settings,
  ready,
}: {
  page: Page
  navigate: (p: Page) => void
  settings: () => void
  ready: boolean
}) {
  const items = [
    { id: 'overview', icon: LayoutDashboard },
    { id: 'economy', icon: Landmark },
    { id: 'politics', icon: Vote },
    { id: 'science', icon: Microscope },
    { id: 'directory', icon: Flag },
    { id: 'journal', icon: BookOpen },
    { id: 'simulation', icon: Gauge },
  ] as const
  return (
    <header className="topbar">
      <div className="top-inner">
        <button
          className="brand"
          disabled={!ready}
          onClick={() => navigate('overview')}
          aria-label={'HEGEMONY · ' + t.overview}
        >
          <img width="39" height="39" alt="" src={import.meta.env.BASE_URL + 'mark.svg'} />
          <span>
            <strong>HEGEMONY</strong>
            <small>THE NEW WORLD ORDER</small>
          </span>
        </button>
        <nav className="main-nav" aria-label="HEGEMONY">
          {items.map(({ id, icon: Icon }) => (
            <button
              key={id}
              disabled={!ready}
              onClick={() => navigate(id)}
              aria-current={page === id ? 'page' : undefined}
            >
              <Icon size={16} aria-hidden="true" />
              {t[id]}
            </button>
          ))}
        </nav>
        <div className="top-tools">
          <span className="local-indicator">
            <i />
            {t.localSession}
          </span>
          <button
            className="icon-btn settings-btn"
            disabled={!ready}
            aria-label={t.settings}
            onClick={settings}
          >
            <Settings2 size={18} />
          </button>
        </div>
      </div>
    </header>
  )
}
