import { useState } from 'react'
import { ArrowRight, Flag, History, LogOut, Vote } from 'lucide-react'
import {
  campaignGroups,
  parties,
  playerParty,
  programmes,
  type Programme,
} from '../../data/politics'
import { campaignGain, electionOutlook, mandateSeats } from '../../engine/politics/parliament'
import type { PoliticalEvent } from '../../engine/politics/model'
import { dateLabel, t } from '../../i18n'
import { Panel, Ledger } from '../economy/shared'
import { Action, Bar, Change, l, motionLabel, signed, type Props } from './shared'

export function eventDescription(e: PoliticalEvent) {
  switch (e.type) {
    case 'division':
      return [
        motionLabel(e.motion),
        e.passed ? l.votePassed : l.voteFailed,
        e.votes + ' / ' + e.threshold,
      ].join(' · ')
    case 'election':
      return [
        e.party === e.previous ? l.hold : l.loss,
        l.party[e.party],
        l.mandateResult + ' ' + e.mandate,
      ].join(' · ')
    case 'campaign':
      return l.programmes[e.programme] + ' · ' + signed(e.gain)
    case 'appointment':
      return l.portfolios[e.portfolio] + ' · ' + l.candidates[e.candidate]
    default:
      return 'party' in e ? l.party[e.party] : ''
  }
}
export function Events({ ctx, compact = false }: { ctx: Props; compact?: boolean }) {
  const all = ctx.p.events.slice().reverse()
  return (
    <Panel title={l.history} icon={<History />}>
      {!all.length ? (
        <p>{l.empty}</p>
      ) : (
        <ol className="pol-events">
          {(compact ? all.slice(0, 3) : all).map((e, i) => (
            <li key={all.length - i}>
              <time>{dateLabel(e.turn)}</time>
              <div>
                <strong>{l.events[e.type]}</strong>
                <p>{eventDescription(e)}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
      {compact && all.length > 3 && (
        <button className="text-btn" onClick={() => ctx.open('events')}>
          {l.seeAll}
          <ArrowRight size={14} />
        </button>
      )}
    </Panel>
  )
}

export function Elections(ctx: Props) {
  const { p, turn, open } = ctx
  const [confirm, setConfirm] = useState(false)
  const [topic, choose] = useState<Programme>('jobs')
  const estimate = electionOutlook(p, turn)
  const last = p.lastBallot,
    government = p.ruler === playerParty
  // The same limits as the ballot, including its uncertainty.

  return (
    <div className="econ-columns">
      <div className="econ-stack">
        <Panel title={l.election} icon={<Vote />}>
          <div className="pol-lead">
            {l.ballots[p.system]} · {dateLabel(p.nextElection)}
          </div>
          <div className="pol-forecast">
            <span>
              {l.mandate}{' '}
              <b>
                {mandateSeats(estimate.cabinet - 3)}–{mandateSeats(estimate.cabinet + 3)}
              </b>
            </span>
            <strong>{l.needed} 51</strong>
          </div>
          <Bar value={mandateSeats(estimate.cabinet)} limit={51} />
          <Ledger
            rows={[
              [l.ruler, l.party[p.ruler]],
              [l.remaining, p.nextElection - turn + ' ' + l.months],
              [l.fatigue, signed(-estimate.fatigue)],
              [l.bias, signed(estimate.bias)],
              [l.campaign, signed(estimate.activity)],
            ]}
          />
          <p className="form-hint">{l.forecastNote}</p>
          <div className="pol-buttons">
            <button className="secondary" onClick={() => open('reforms', { type: 'early' })}>
              {l.early}
              <ArrowRight size={15} />
            </button>
            <button className="secondary" onClick={() => open('reforms', { type: 'confidence' })}>
              {l.confidence}
              <ArrowRight size={15} />
            </button>
          </div>
        </Panel>
        <Panel title={l.latest} icon={<History />}>
          {last ? (
            <>
              <div className="pol-lead">
                {dateLabel(last.turn)} · {last.winner === last.ruler ? l.hold : l.loss}
              </div>
              <Ledger
                rows={[
                  [l.prior, l.party[last.ruler]],
                  [l.newRuler, l.party[last.winner]],
                  [l.mandateResult, last.mandate],
                  [l.swing, signed(last.variation)],
                ]}
              />
              <h3>{l.mandates}</h3>
              <Ledger
                rows={parties.map((k) => [
                  l.party[k],
                  <>
                    {p.seats[k]} <Change n={p.seats[k] - last.oldSeats[k]} />
                  </>,
                ])}
              />
            </>
          ) : (
            <p>{l.noElection}</p>
          )}
          <Ledger
            rows={[
              [l.totalElections, p.elections],
              [l.transfers, p.transfers],
            ]}
          />
        </Panel>
      </div>
      <div className="econ-stack">
        <Panel title={l.campaign} icon={<Flag />}>
          <div className="pol-lead">
            {l.momentum} · {p.momentum} / 30
          </div>
          <p>{l.campaignHint}</p>
          <div className="pol-options">
            {programmes.map((key) => (
              <button key={key} aria-pressed={key === topic} onClick={() => choose(key)}>
                {l.programmes[key]}
                <b>{signed(campaignGain(p, key))}</b>
              </button>
            ))}
          </div>
          <p className="form-hint">
            {l.voters} · {campaignGroups[topic].map((g) => l.groups[g]).join(', ')}. {l.gainHint}
          </p>
          {p.lastCampaign !== null && p.lastCampaign + 3 > turn && (
            <p>
              {l.nextCampaign} · {dateLabel(p.lastCampaign + 3)}
            </p>
          )}
          <Action
            ctx={ctx}
            action={{ kind: 'campaign', programme: topic }}
            label={l.campaignAction}
          />
        </Panel>
        {government ? (
          <Panel title={l.resign} icon={<LogOut />}>
            <p>{l.resignHint}</p>
            {confirm ? (
              <>
                <Action
                  ctx={ctx}
                  action={{ kind: 'resign' }}
                  label={l.confirm}
                  secondary
                  onSuccess={() => open('mandate')}
                />
                <button className="text-btn" onClick={() => setConfirm(false)}>
                  {t.cancel}
                </button>
              </>
            ) : (
              <button
                className="secondary"
                disabled={ctx.disabled}
                onClick={() => setConfirm(true)}
              >
                {l.resign}
              </button>
            )}
          </Panel>
        ) : (
          <Panel title={l.returnToPower}>
            <p>{l.recoverHint}</p>
            <button className="secondary" onClick={() => open('parliament')}>
              {l.more}
              <ArrowRight size={15} />
            </button>
          </Panel>
        )}
      </div>
    </div>
  )
}
