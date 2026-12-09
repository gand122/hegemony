import { BookOpen, ChevronRight } from 'lucide-react'
import type { World } from '../engine/model'
import { dateLabel, money, t } from '../i18n'

export function Journal({
  world,
  compact = false,
  open,
}: {
  world: World
  compact?: boolean
  open?: () => void
}) {
  const entries = [
    ...[...world.reports].reverse().map((r) => ({
      id: 'month-' + r.turn,
      turn: r.turn,
      color: 'green',
      title: t.eventSettled + ' · ' + dateLabel(r.turn - 1),
      body: t.balance + ' ' + (r.closing >= r.opening ? '+' : '') + money(r.closing - r.opening),
    })),
    {
      id: 'mandate',
      turn: 0,
      color: 'gold',
      title: t.eventMandate,
      body: t.mandateFor + ' — ' + t.countries[world.player].name + '.',
    },
    {
      id: 'start',
      turn: 0,
      color: 'green',
      title: t.eventStarted,
      body: t.seed + ' · ' + world.seed,
    },
  ]
  return (
    <section className={'journal-section' + (compact ? '' : ' journal-full')}>
      {compact && (
        <div className="section-title">
          <h2>
            <BookOpen />
            {t.eventLog}
          </h2>
          <button className="text-btn" onClick={open} aria-label={t.allEvents}>
            <ChevronRight size={17} />
          </button>
        </div>
      )}
      {!compact && <p className="section-note">{t.journalArchive}</p>}
      <ol className="timeline">
        {(compact ? entries.slice(0, 2) : entries).map((e) => (
          <li key={e.id}>
            <i className={'timeline-dot ' + e.color} />
            <div className="event-heading">
              <strong>{e.title}</strong>
              <time>{dateLabel(e.turn)}</time>
            </div>
            <p>{e.body}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}
