import { useState } from 'react'
import {
  BriefcaseBusiness,
  Check,
  ChevronRight,
  ClipboardCheck,
  Compass,
  History,
  SlidersHorizontal,
} from 'lucide-react'
import { strategies, strategyIds } from '../../data/strategies'
import { pairs } from '../../data/industries'
import { countries } from '../../data/countries'
import { needs, proposals } from '../../engine/economy/minister'
import { duration, requirements } from '../../engine/economy/scenario'
import { monthIndex } from '../../engine/calendar'
import {
  defaultsByLevel,
  levelSchema,
  modeSchema,
  limitSchema,
  type Entry,
  type Task,
} from '../../engine/government/model'
import { dateLabel, money, number, t } from '../../i18n'
import { Ledger, Panel, targetName, type EconomicProps } from './shared'
import type { Visit } from './Briefing'
import { Wiki } from './Wiki'

const l = t.ministry
export function Strategy({ world, disabled, decide, visit }: EconomicProps & { visit: Visit }) {
  const m = world.government.economy
  const [choice, choose] = useState(m.strategy)
  const { target, inputs, allocation: a } = strategies[choice]
  const [title, benefit, risk] = l.strategies[choice]
  const base = countries[world.player].monthlyExpenses
  const policy = world.countries[world.player].economy.policy
  const req = requirements(world.player, target, 'build'),
    months = duration(target, 'build')
  const plan = Math.round((base * a.spending) / 100)
  return (
    <div className="ministry-grid strategy-grid">
      <Panel title={l.strategy} icon={<Compass />}>
        <div className="strategy-options">
          {strategyIds.map((id) => (
            <button
              key={id}
              aria-label={l.strategies[id][0]}
              aria-pressed={choice === id}
              onClick={() => choose(id)}
            >
              {l.strategies[id][0]}
              {id === m.strategy ? (
                <small>{m.ratified ? l.selected : l.suggested}</small>
              ) : (
                <ChevronRight size={15} />
              )}
            </button>
          ))}
        </div>
      </Panel>
      <Panel title={title} icon={<BriefcaseBusiness />}>
        <p className="strategy-benefit">
          {benefit}
          <Wiki topic="strategy" />
        </p>
        <p className="strategy-risk">{risk}</p>
        <Ledger
          rows={[
            [l.limit, money(plan)],
            [l.delta, money(plan - Math.round((base * policy.spending) / 100))],
            [
              l.allocated,
              [
                a.industryShare,
                a.infrastructureShare,
                100 - a.industryShare - a.infrastructureShare,
              ].join(' / ') + ' %',
            ],
            [l.priority, inputs.map((g) => t.eco.goods[g]).join(', ')],
            [l.project, targetName(target)],
            [l.minimum, months + ' ' + l.months],
            [l.estimate, money(req.cash * months)],
          ]}
        />
        <details className="econ-details">
          <summary>{l.preferences}</summary>
          <Ledger
            rows={[
              [
                l.inputs,
                pairs(req.materials)
                  .map(([g, q]) => t.eco.goods[g] + ' × ' + q)
                  .join(', '),
              ],
              [l.specialists, number(req.crew)],
            ]}
          />
        </details>
        <p className="form-hint">
          {l.costHint} {l.consequence}
        </p>
        <button
          className="primary"
          disabled={
            disabled ||
            (world.government.tutorial.step !== 'strategy' &&
              m.ratified &&
              choice === m.strategy &&
              policy.spending === a.spending &&
              policy.industryShare === a.industryShare &&
              policy.infrastructureShare === a.infrastructureShare)
          }
          onClick={async () => {
            if (await decide({ type: 'strategy', strategy: choice }))
              visit(world.government.tutorial.step === 'strategy' ? 'budget' : 'home')
          }}
        >
          {l.confirm}
        </button>
      </Panel>
    </div>
  )
}

function LogLine({ entry: x }: { entry: Entry }) {
  switch (x.type) {
    case 'supply':
      return (
        <>
          <strong>
            {t.eco.goods[x.good]} × {x.quantity} · {t.countries[x.seller].name}
          </strong>
          <span>
            {l.stockReason[x.reason]} · {money(x.cost)} / {money(x.limit)}
          </span>
        </>
      )
    case 'unavailable':
      return (
        <>
          <strong>{t.eco.goods[x.good]}</strong>
          <span>{l.noFunds}</span>
        </>
      )
    case 'tax':
      return (
        <>
          <strong>
            {l.tax} · {x.rate} %
          </strong>
          <span>{l.signed}</span>
        </>
      )
    case 'invest':
      return (
        <>
          <strong>
            {l.ordered} · {targetName(x.target)}
          </strong>
          <span>
            {l.strategies[x.strategy][0]} · {x.approved ? l.signed : l.byMinister}
          </span>
        </>
      )
    case 'cancel':
      return (
        <strong>
          {l.cancelled} · {l.tasks[x.task]}
        </strong>
      )
  }
}

function Plan({ world, disabled, decide }: EconomicProps) {
  const m = world.government.economy,
    p = proposals(world),
    orders = needs(world)
  const turn = monthIndex(world.date)
  function resolve(task: Task, approve: boolean) {
    void decide({ type: 'resolve', task, approve, turn })
  }
  const months = duration(p.target, 'build')
  return (
    <Panel title={l.orders} icon={<ClipboardCheck />}>
      {!orders.length && !p.tax && !p.invest && <p className="form-hint">{l.noOrders}</p>}
      {p.invest && (
        <article className="decision">
          <small>{m.mode === 'full' ? l.auto : l.wait}</small>
          <h3>
            {l.tasks.invest} · {targetName(p.target)}
          </h3>
          <p>{l.projectNote}</p>
          <Ledger
            rows={[
              [l.publicCost, money(p.cost)],
              [l.estimate, money(months * p.cost)],
              [l.minimum, months + ' ' + l.months],
            ]}
          />
          <div className="ministry-actions">
            {m.mode === 'partial' && (
              <button
                className="primary"
                disabled={disabled}
                onClick={() => resolve('invest', true)}
              >
                {l.approve}
              </button>
            )}
            <button
              className="secondary"
              disabled={disabled}
              onClick={() => resolve('invest', false)}
            >
              {l.defer}
            </button>
          </div>
        </article>
      )}
      {p.tax && (
        <article className="decision">
          <small>{l.wait}</small>
          <h3>
            {l.tax} · {world.countries[world.player].economy.policy.incomeTax} → {p.rate} %
            <Wiki topic="tax" />
          </h3>
          <p>{l.taxNote}</p>
          <div className="ministry-actions">
            <button className="primary" disabled={disabled} onClick={() => resolve('tax', true)}>
              {l.approve}
            </button>
            <button disabled={disabled} className="secondary" onClick={() => resolve('tax', false)}>
              {l.cancel}
            </button>
          </div>
        </article>
      )}
      {!!orders.length && (
        <article className="decision">
          <small>{l.auto}</small>
          <h3>
            {l.buy} · {l.upTo} {money(m.limit)}
            <Wiki topic="currency" />
          </h3>
          <p>{l.autoNote}</p>
          <Ledger
            rows={orders.map(({ action: o }) => [
              t.eco.goods[o.good] + ' · ' + l.upTo + ' ' + o.quantity,
              l.stockReason[o.reason],
            ])}
          />
          <button
            className="secondary"
            disabled={disabled}
            onClick={() => resolve('supply', false)}
          >
            {l.cancel}
          </button>
        </article>
      )}
    </Panel>
  )
}

export function Cabinet(props: EconomicProps) {
  const { world, disabled, decide } = props
  const { level, economy: m, tutorial } = world.government
  const [mode, setMode] = useState(
    tutorial.step === 'delegate' && m.mode === 'manual' ? 'partial' : m.mode
  )
  const [limit, setLimit] = useState(m.limit)
  return (
    <div className="ministry-grid">
      <div className="econ-stack">
        <Panel title={l.mode} icon={<SlidersHorizontal />}>
          <div className="econ-fields authority-fields">
            <label>
              {l.mode}
              <select value={mode} onChange={(ev) => setMode(modeSchema.parse(ev.target.value))}>
                {modeSchema.options.map((id) => (
                  <option key={id} value={id}>
                    {l.modes[id]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {l.cap}
              <input
                type="number"
                min={0}
                step={1}
                max={100000}
                disabled={mode === 'manual' && limitSchema.safeParse(limit).success}
                value={Number.isNaN(limit) ? '' : limit}
                onChange={(ev) => setLimit(ev.target.valueAsNumber)}
              />
            </label>
          </div>
          <p className="form-hint">
            {l.powers[mode]} <Wiki topic="minister" />
          </p>
          <p className="form-hint">{l.capNote}</p>
          <strong className="active-mandate">
            {l.inForce} · {l.modes[m.mode]}
            {m.mode !== 'manual' && ' · ' + money(m.limit)}
          </strong>
          <button
            className="primary"
            disabled={
              disabled ||
              !limitSchema.safeParse(limit).success ||
              (mode === m.mode && limit === m.limit && tutorial.step !== 'delegate')
            }
            onClick={() => void decide({ type: 'delegate', mode, limit })}
          >
            {l.apply}
          </button>
        </Panel>
        <Panel title={l.level} icon={<SlidersHorizontal />}>
          <div className="strategy-options">
            {levelSchema.options.map((id) => (
              <button
                aria-pressed={level === id}
                disabled={disabled}
                key={id}
                onClick={async () => {
                  if (await decide({ type: 'management', level: id })) setMode(defaultsByLevel[id])
                }}
              >
                <span>
                  {l.levels[id]}
                  <small>{l.descriptions[id]}</small>
                </span>
                {level === id && <Check size={18} />}
              </button>
            ))}
          </div>
          <p className="form-hint">{l.levelNote}</p>
        </Panel>
      </div>
      <div className="econ-stack">
        <Plan {...props} />
        <Panel title={l.log} icon={<History />}>
          {m.log.length ? (
            <ul className="econ-orders minister-log">
              {m.log
                .slice()
                .reverse()
                .map((entry, i) => (
                  <li key={i}>
                    <div>
                      <small>{dateLabel(entry.turn)}</small>
                      <LogLine entry={entry} />
                    </div>
                  </li>
                ))}
            </ul>
          ) : (
            <p className="form-hint">{l.emptyLog}</p>
          )}
        </Panel>
      </div>
    </div>
  )
}
