import { lazy, Suspense, useEffect, useState } from 'react'
import {
  ArrowRight,
  CalendarDays,
  CheckCheck,
  ChevronRight,
  CircleAlert,
  Database,
  Flag,
  Focus,
} from 'lucide-react'
import { CommandBrief, Tutorial, type Section, type Visit } from './economy/Briefing'
import type { Target } from '../engine/economy/model'
import type { Good } from '../data/resources'
import { inOffice } from '../engine/politics/scenario'
import { PoliticalAlert } from './politics/PoliticalAlert'
import { connectClock } from '../app/clock'
import { Simulation } from './Simulation'
import { useSession } from '../app/store'
import type { CountryId } from '../data/countries'
import { elapsedDays, monthIndex, HORIZON_YEAR, START_YEAR } from '../engine/calendar'
import { formatGameDate, t } from '../i18n'
import { Atlas } from './Atlas'
import { Dialog } from './Dialog'
import { Directory } from './Directory'
import { Dossier, Profile } from './Dossier'
import { Header, type Page } from './Header'
import { Journal } from './Journal'
import { Settings } from './Settings'
import { SystemCatalog, Systems } from './Systems'

const PoliticsPage = lazy(() => import('./politics/PoliticsPage'))
const SciencePage = lazy(() => import('./science/SciencePage'))
const EconomyPage = lazy(() => import('./economy/EconomyPage'))
const Finances = lazy(() => import('./Finances'))
type Modal = 'settings' | 'profile' | 'systems' | 'finance' | 'atlas' | null
export function App() {
  const { world, open, busy, error, dispatch } = useSession()
  const [page, setPage] = useState<Page>('overview')
  const [section, setSection] = useState<Section>('home')
  const [good, setGood] = useState<Good>()
  const [target, setTarget] = useState<Target>()
  const visit: Visit = (next, resource, industry) => {
    navigate('economy')
    setSection(next)
    setGood(resource)
    setTarget(industry)
  }
  const [selection, select] = useState<CountryId | null>(null)
  const [focus, setFocus] = useState<CountryId | null>(null)
  const [newPlayer, setNewPlayer] = useState<CountryId>()
  const [modal, setModal] = useState<Modal>(null)
  useEffect(() => {
    void open()
  }, [open])
  useEffect(connectClock, [])
  const selected = selection ?? world?.player ?? 'RUS'
  function navigate(next: Page) {
    if (next === 'economy') {
      setSection('home')
      setGood(undefined)
      setTarget(undefined)
    }
    setPage(next)
    setFocus(null)
    setModal(null)
    window.scrollTo(0, 0)
  }
  const title = {
    overview: t.commandCenter,
    economy: t.ministry.title,
    science: t.research.title,
    politics: t.domestic.title,
    directory: t.countryDirectory,
    journal: t.eventLog,
    simulation: t.simulation,
  }[page]
  const showPause = world && !world.paused && page !== 'simulation'
  return (
    <>
      <Header
        page={page}
        navigate={navigate}
        ready={!!world}
        settings={() => {
          setNewPlayer(undefined)
          setModal('settings')
        }}
      />
      <main className="shell min-w-0">
        {error && (
          <div className="error-box" role="alert">
            <CircleAlert size={18} />
            <div>
              <strong>{t.errorTitle}</strong>
              <p>{t.errors[error]}</p>
            </div>
            <button className="secondary" disabled={busy} onClick={() => void open()}>
              {t.retry}
            </button>
          </div>
        )}
        {!world ? (
          !error && (
            <p className="opening" role="status">
              {t.loading}
            </p>
          )
        ) : (
          <>
            <div className="page-intro">
              <div>
                <p className="eyebrow">
                  <span className="campaign-rule" />
                  {t.campaign}{' '}
                  <span className="year-range">
                    {START_YEAR} — {HORIZON_YEAR}
                  </span>
                </p>
                <h1>{title}</h1>
              </div>
              <div className="turn-controls">
                <div
                  className="date-box tabular-nums"
                  aria-live={world.paused ? 'polite' : 'off'}
                  aria-atomic="true"
                >
                  <CalendarDays size={18} />
                  <div>
                    <strong data-testid="game-date">{formatGameDate(world.date)}</strong>
                    <small>
                      {t.turn} <span>{String(elapsedDays(world.date) + 1).padStart(3, '0')}</span>
                    </small>
                  </div>
                </div>
                <button
                  className="primary next-turn"
                  disabled={busy || !!error || (!world.paused && !showPause)}
                  onClick={() =>
                    void dispatch(
                      showPause
                        ? { type: 'setPaused', paused: true }
                        : { type: 'advance', expectedTurn: monthIndex(world.date) }
                    )
                  }
                >
                  {showPause ? t.pauseClock : t.advance}
                  <ChevronRight size={17} />
                </button>
              </div>
            </div>
            {world.date.year > HORIZON_YEAR && <p className="section-note">{t.afterHorizon}</p>}
            {page !== 'politics' && (
              <PoliticalAlert world={world} open={() => navigate('politics')} />
            )}
            {inOffice(world) && page === 'overview' && <CommandBrief world={world} visit={visit} />}
            {inOffice(world) && (
              <Tutorial
                world={world}
                visit={visit}
                section={page === 'economy' ? section : null}
                overview={page === 'overview'}
              />
            )}
            {page === 'overview' ? (
              <div className="overview">
                <Atlas
                  selected={selected}
                  onSelect={select}
                  initialFocus={focus}
                  expand={() => setModal('atlas')}
                />
                <Dossier id={selected} world={world} more={() => setModal('profile')} />
                <Systems
                  politics={() => navigate('politics')}
                  science={() => navigate('science')}
                  all={() => setModal('systems')}
                  finances={() => navigate('economy')}
                />
                <Journal world={world} compact open={() => navigate('journal')} />
              </div>
            ) : page === 'politics' ? (
              <Suspense fallback={<p className="opening">{t.loading}</p>}>
                <PoliticsPage world={world} visit={visit} />
              </Suspense>
            ) : page === 'science' ? (
              <Suspense fallback={<p className="opening">{t.loading}</p>}>
                <SciencePage world={world} visit={visit} />
              </Suspense>
            ) : page === 'economy' ? (
              <Suspense fallback={<p className="opening">{t.loading}</p>}>
                <EconomyPage
                  world={world}
                  tab={section}
                  visit={visit}
                  good={good}
                  target={target}
                  ledger={() => setModal('finance')}
                />
              </Suspense>
            ) : page === 'directory' ? (
              <Directory
                world={world}
                inspect={(id) => {
                  select(id)
                  setModal('profile')
                }}
              />
            ) : page === 'simulation' ? (
              <Simulation
                world={world}
                onImported={() => {
                  select(null)
                  setFocus(null)
                }}
              />
            ) : (
              <Journal world={world} />
            )}
            <footer className="page-footer">
              <span>
                <span className="footer-brand">HEGEMONY</span>
                <em />
                v0.5.0
              </span>
              {page !== 'overview' && (
                <span>
                  <Database size={12} />
                  {t.gameData}
                </span>
              )}
              <span>
                {error ? <CircleAlert size={14} /> : <CheckCheck size={14} />}
                {error ? t.errorTitle : busy ? t.saving : t.saved}
              </span>
            </footer>
            {modal === 'settings' && (
              <Dialog title={t.settings} onClose={() => setModal(null)}>
                <Settings
                  initialPlayer={newPlayer}
                  world={world}
                  done={(id) => {
                    select(id)
                    navigate('overview')
                  }}
                />
              </Dialog>
            )}
            {modal === 'profile' && (
              <Dialog title={t.dossier} onClose={() => setModal(null)}>
                <Profile id={selected} world={world} />
                <div className="dialog-actions">
                  <button
                    className="primary wide"
                    onClick={() => {
                      setNewPlayer(selected)
                      setModal('settings')
                    }}
                  >
                    {t.domestic.newCampaign}
                    <ArrowRight size={15} />
                  </button>
                </div>
                <div className="dialog-actions">
                  {page === 'directory' ? (
                    <button
                      className="secondary wide"
                      onClick={() => {
                        navigate('overview')
                        setFocus(selected)
                      }}
                    >
                      <Focus size={15} />
                      {t.focusCountry}
                    </button>
                  ) : (
                    <button className="secondary wide" onClick={() => navigate('directory')}>
                      <Flag size={14} />
                      {t.countryDirectory}
                      <ArrowRight size={14} />
                    </button>
                  )}
                </div>
              </Dialog>
            )}
            {modal === 'systems' && (
              <Dialog title={t.allSystems} onClose={() => setModal(null)} wide>
                <SystemCatalog />
              </Dialog>
            )}
            {modal === 'finance' && (
              <Dialog title={t.finances} onClose={() => setModal(null)}>
                <Suspense fallback={<p className="dialog-content">{t.loading}</p>}>
                  <Finances world={world} />
                </Suspense>
              </Dialog>
            )}
            {modal === 'atlas' && (
              <Dialog title={t.worldMap} onClose={() => setModal(null)} wide>
                <Atlas selected={selected} onSelect={select} large />
              </Dialog>
            )}
          </>
        )}
      </main>
    </>
  )
}
