import { ArrowRight, Clock3, Handshake } from 'lucide-react'
import type { World } from '../../engine/model'
import type { Domestic, Motion, PoliticalAction } from '../../engine/politics/model'
import { playerParty, type Party } from '../../data/politics'
import { actionBlock, actionCost } from '../../engine/politics/parliament'
import { dateLabel, t, number } from '../../i18n'
import type { Visit } from '../economy/Briefing'

export const l = t.domestic
export type Tab = keyof typeof l.tabs
export type PageArgs = { world: World; visit: Visit }
export interface Props extends PageArgs {
  p: Domestic
  turn: number
  open: (tab: Tab, motion?: Motion) => void
  disabled: boolean
  send: (action: PoliticalAction) => Promise<boolean>
}
export const signed = (n: number) => (Math.abs(n) < 0.005 ? '0' : (n > 0 ? '+' : '') + number(n))
export const partyColor = (key: Party) => 'var(--party-' + key + ')'
export function partyRole(p: Domestic, key: Party) {
  if (key === playerParty) return l.yourParty
  if (key === p.ruler) return l.ruler
  if (p.coalition.includes(key)) return l.partner
  if (p.allies.includes(key)) return l.ally
  return l.rival
}
export function motionLabel(m: Motion) {
  switch (m.type) {
    case 'law':
      return (m.enact ? l.enact : l.repeal) + ' · ' + l.laws[m.law]
    case 'budget':
      return l.budget + ' · ' + l.budgets[m.choice]
    case 'constitution':
      return l.constitution + ' · ' + l.systems[m.system]
    default:
      return l[m.type]
  }
}
export function Bar({ value, color, limit }: { value: number; color?: string; limit?: number }) {
  return (
    <span className="pol-bar" aria-hidden="true">
      <span style={{ width: value + '%', background: color ?? 'var(--gold)' }} />
      {limit !== undefined && <i style={{ left: limit + '%' }} />}
    </span>
  )
}
export function Change({ n }: { n: number }) {
  return (
    <span className={'pol-change ' + (n > 0 ? 'plus' : n < 0 ? 'minus' : '')}>{signed(n)}</span>
  )
}
export function Action({
  ctx,
  action,
  label,
  secondary = false,
  onSuccess,
}: {
  ctx: Props
  action: PoliticalAction
  label: string
  secondary?: boolean
  onSuccess?: () => void
}) {
  const why = actionBlock(ctx.world, action)
  const cost = actionCost(ctx.p, action)
  async function handle() {
    if (await ctx.send(action)) onSuccess?.()
  }
  return (
    <div className="pol-action">
      <button
        className={secondary ? 'secondary' : 'primary'}
        disabled={ctx.disabled || !!why}
        onClick={() => void handle()}
      >
        {label}
        {!secondary && <ArrowRight size={15} />}
      </button>
      <small>{why ? l.blocks[why] : cost ? cost + ' ' + l.points : l.free}</small>
    </div>
  )
}
export function Agenda({ ctx, detail = false }: { ctx: Props; detail?: boolean }) {
  const { p, open } = ctx
  const { promise, pending } = p
  if (!promise && !pending) return null
  return (
    <section className="pol-agenda">
      {pending && (
        <div>
          <Clock3 size={18} />
          <div>
            <strong>
              {l.pending} · {dateLabel(pending.due)}
            </strong>
            <p>{motionLabel(pending.motion)}</p>
          </div>
          {detail ? (
            <Action ctx={ctx} action={{ kind: 'withdraw' }} label={l.cancelVote} secondary />
          ) : (
            <button className="text-btn" onClick={() => open('reforms', pending.motion)}>
              {l.viewVote}
              <ArrowRight size={14} />
            </button>
          )}
        </div>
      )}
      {promise && (
        <div>
          <Handshake size={18} />
          <div>
            <strong>
              {l.promise} · {l.party[promise.party]}
            </strong>
            <p>
              {l.laws[promise.law]} · {l.deadline} · {dateLabel(promise.due)}
            </p>
          </div>
          {!pending && (
            <button
              className="text-btn"
              onClick={() => open('reforms', { type: 'law', law: promise.law, enact: true })}
            >
              {l.goToPledge}
              <ArrowRight size={14} />
            </button>
          )}
        </div>
      )}
    </section>
  )
}
