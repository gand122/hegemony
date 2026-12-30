import { useRef } from 'react'
import { ArrowRight, ScrollText, Vote } from 'lucide-react'
import { budgets, budgetsByChoice, institutions, laws, parties, systems } from '../../data/politics'
import { division } from '../../engine/politics/parliament'
import type { Motion } from '../../engine/politics/model'
import { dateLabel } from '../../i18n'
import { Panel, Ledger } from '../economy/shared'
import { Action, Bar, l, motionLabel, partyColor, type Props } from './shared'

const split = (a: { industryShare: number; infrastructureShare: number }) =>
  [a.industryShare, a.infrastructureShare, 100 - a.industryShare - a.infrastructureShare].join(
    ' / '
  ) + ' %'
function Explanation({ ctx, m }: { ctx: Props; m: Motion }) {
  switch (m.type) {
    case 'law':
      return (
        <>
          {!m.enact && <p className="form-hint">{l.repealHint}</p>}
          <p>{l.effects[m.law]}</p>
        </>
      )
    case 'budget':
      return (
        <>
          <p>{l.budgetHint}</p>
          <h3>{l.budgetParts}</h3>
          <Ledger
            rows={[
              [l.beforeVote, split(ctx.world.countries[ctx.world.player].economy.policy)],
              [l.afterVote, split(budgetsByChoice[m.choice])],
            ]}
          />
          <button className="text-btn" onClick={() => ctx.visit('budget')}>
            {l.toBudget}
            <ArrowRight size={14} />
          </button>
        </>
      )
    case 'constitution': {
      const rule = institutions[m.system]
      return (
        <>
          <p>{l.systemNotes[m.system]}</p>
          <Ledger
            rows={[
              [l.threshold, rule.bill],
              [l.removal, rule.removal],
              [l.partners, rule.partners],
              [l.term, rule.term + ' ' + l.months],
            ]}
          />
          <p>{l.ruleChange}</p>
        </>
      )
    }
    case 'early':
      return (
        <p>
          {l.earlyHint} · {dateLabel(ctx.turn + 3)}
        </p>
      )
    case 'confidence':
      return <p>{l.confidenceHint}</p>
  }
}

export function Reforms({
  ctx,
  draft,
  choose,
}: {
  ctx: Props
  draft: Motion
  choose: (motion: Motion) => void
}) {
  const { p } = ctx
  const preview = useRef<HTMLDivElement>(null)
  const options = useRef<HTMLDivElement>(null)
  const m =
    p.pending?.motion ?? (draft.type === 'law' ? { ...draft, enact: !p.laws[draft.law] } : draft)
  const vote = division(p, m)
  function identity(option: Motion) {
    switch (option.type) {
      case 'law':
        return option.law
      case 'constitution':
        return option.system
      case 'budget':
        return option.choice
      default:
        return option.type
    }
  }
  function select(motion: Motion) {
    choose(motion)
    if (window.matchMedia('(max-width: 850px)').matches)
      preview.current?.scrollIntoView({ block: 'start' })
  }
  function item(motion: Motion, label: string, tag?: string) {
    return (
      <button
        key={identity(motion)}
        disabled={!!p.pending}
        aria-pressed={identity(motion) === identity(m)}
        onClick={() => select(motion)}
      >
        {label}
        {tag && <small>{tag}</small>}
      </button>
    )
  }
  return (
    <div className="pol-reforms">
      <Panel title={l.agendaItems} icon={<ScrollText />}>
        <div className="pol-options" ref={options}>
          {laws.map((law) =>
            item(
              { type: 'law', law, enact: !p.laws[law] },
              l.laws[law],
              p.laws[law] ? l.active : l.inactive
            )
          )}
          <h3>{l.budget}</h3>
          {budgets.map((choice) => item({ type: 'budget', choice }, l.budgets[choice]))}
          <h3>{l.institutions}</h3>
          {item({ type: 'confidence' }, l.confidence)}
          {item({ type: 'early' }, l.early)}
          <h3>{l.constitution}</h3>
          {systems.map((system) =>
            item(
              { type: 'constitution', system },
              l.systems[system],
              p.system === system ? l.active : undefined
            )
          )}
        </div>
      </Panel>
      <Panel title={l.prediction} icon={<Vote />}>
        <div className="pol-lead" ref={preview} aria-live="polite">
          {motionLabel(m)}
        </div>
        <Explanation ctx={ctx} m={m} />
        <div className="pol-forecast">
          <span>
            {l.votes} <b>{vote.votes}</b>
          </span>
          <span>
            {l.needed} <b>{vote.threshold}</b>
          </span>
          <strong className={vote.passed ? 'plus' : 'minus'}>
            {vote.passed ? l.willPass : l.willFail}
          </strong>
        </div>
        <Bar
          value={vote.votes}
          limit={vote.threshold}
          color={vote.passed ? 'var(--pol-good)' : 'var(--pol-bad)'}
        />
        <h3>{l.supporters}</h3>
        <Ledger
          rows={parties.map((k) => [
            l.party[k],
            <span style={{ color: partyColor(k) }}>
              {vote.support[k]} / {p.seats[k]}
            </span>,
          ])}
        />
        <p className="form-hint">
          {l.voteHint} {l.voteCost}
        </p>
        {p.pending ? (
          <p className="gold">
            {l.pending} · {dateLabel(p.pending.due)}
          </p>
        ) : (
          <Action ctx={ctx} action={{ kind: 'submit', motion: m }} label={l.action} />
        )}
        {!p.pending && (
          <button
            className="text-btn pol-change-project"
            onClick={() => options.current?.scrollIntoView({ block: 'start' })}
          >
            {l.changeVote}
          </button>
        )}
        <button className="text-btn" onClick={() => ctx.open('parliament')}>
          {l.negotiate}
          <ArrowRight size={14} />
        </button>
      </Panel>
    </div>
  )
}
