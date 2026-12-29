import { ArrowRight, Vote } from 'lucide-react'
import type { World } from '../../engine/model'
import { monthIndex } from '../../engine/calendar'
import { inOffice } from '../../engine/politics/scenario'
import { t, dateLabel } from '../../i18n'
import './context.css'

const l = t.domestic
function briefing(world: World): [string, string] | null {
  const p = world.domestic[world.player],
    turn = monthIndex(world.date)
  if (!inOffice(world)) return [l.opposition, l.noOffice]
  if (p.crisis) return [l.crisis, l.crisisHint]
  if (p.stressMonths) return [l.risk, l.riskHint]
  if (p.pending) return [l.pending, l.scheduled]
  for (const event of [...p.events].reverse()) {
    if (event.turn !== turn) break
    switch (event.type) {
      case 'division':
        return [
          event.passed ? l.votePassed : l.voteFailed,
          l.votes + ' · ' + event.votes + ' / ' + event.threshold,
        ]
      case 'accession':
        return [l.office, l.party[event.party]]
      case 'election':
        return [
          l.events.election,
          l.party[event.party] + ' · ' + l.mandateResult + ' ' + event.mandate,
        ]
      case 'promiseBroken':
      case 'promiseKept':
        return [l.events[event.type], l.party[event.party]]
    }
  }
  if (p.promise && p.promise.due - turn <= 2)
    return [l.promise, l.laws[p.promise.law] + ' · ' + dateLabel(p.promise.due)]
  if (p.nextElection - turn <= 3) return [l.next, dateLabel(p.nextElection)]
  return null
}

export function PoliticalAlert({ world, open }: { world: World; open: () => void }) {
  const notice = briefing(world)
  if (!notice) return null
  return (
    <aside className="political-alert" aria-live="polite">
      <Vote size={19} />
      <div>
        <strong>{notice[0]}</strong>
        <p>{notice[1]}</p>
      </div>
      <button className="text-btn" onClick={open}>
        {inOffice(world) ? l.title : l.returnToPower}
        <ArrowRight size={15} />
      </button>
    </aside>
  )
}
