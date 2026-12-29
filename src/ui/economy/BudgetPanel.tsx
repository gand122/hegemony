import { useState } from 'react'
import { Landmark, ReceiptText } from 'lucide-react'
import { countries } from '../../data/countries'
import { money, t } from '../../i18n'
import { fundingPlan, limit } from '../../engine/science/rules'
import { planBudget, debtLimit } from '../../engine/economy/budget'
import { monthIndex } from '../../engine/calendar'
import { outlay, policySchema, revenue, type Policy } from '../../engine/economy/model'
import { Ledger, Panel, PeriodNote, type EconomicProps } from './shared'

export function BudgetPanel({
  world,
  disabled,
  decide,
  ledger,
}: EconomicProps & { ledger: () => void }) {
  const e = world.countries[world.player].economy,
    base = countries[world.player],
    b = e.budget,
    l = t.eco
  const [draft, setDraft] = useState<Policy>({ ...e.policy })
  const teaching = world.government.tutorial.step === 'budget'
  const valid = policySchema.safeParse(draft).success
  const estimate = valid
    ? planBudget(
        world.player,
        { ...e, policy: draft },
        world.seed,
        monthIndex(world.date) + 1,
        world.domestic[world.player]
      )
    : null
  const s = world.science[world.player]
  const allocation = estimate
    ? fundingPlan(world, world.player, limit(estimate.b.services, s), s.queue[0] ?? null)
    : null
  const science = allocation ? allocation.training + allocation.research : 0
  const fields: [keyof Policy, number, number][] = [
    ['incomeTax', 0, 50],
    ['businessTax', 0, 50],
    ['spending', 50, 150],
    ['industryShare', 0, 100],
    ['infrastructureShare', 0, 100],
  ]
  return (
    <div className="econ-columns">
      <Panel title={l.policy} icon={<Landmark />}>
        <form
          onSubmit={(ev) => {
            ev.preventDefault()
            if (valid) void decide({ type: 'setPolicy', policy: draft })
          }}
        >
          {teaching && (
            <button
              type="button"
              className="secondary mb-4"
              disabled={!valid || draft.industryShare + draft.infrastructureShare >= 100}
              onClick={() => setDraft({ ...draft, industryShare: draft.industryShare + 1 })}
            >
              {t.ministry.preset}
            </button>
          )}
          <div className="econ-fields">
            {fields.map(([key, min, max]) => (
              <label key={key}>
                {l[key]}
                <input
                  required
                  type="number"
                  step={1}
                  min={min}
                  max={max}
                  value={Number.isNaN(draft[key]) ? '' : draft[key]}
                  onChange={(ev) => setDraft({ ...draft, [key]: ev.target.valueAsNumber })}
                />
              </label>
            ))}
          </div>
          {valid ? (
            <>
              <div className="allocation" aria-hidden="true">
                <i style={{ width: 100 - draft.industryShare - draft.infrastructureShare + '%' }} />
                <i style={{ width: draft.industryShare + '%' }} />
                <i style={{ width: draft.infrastructureShare + '%' }} />
              </div>
              <Ledger
                rows={[
                  [l.socialShare, 100 - draft.industryShare - draft.infrastructureShare + ' %'],
                  [l.planLimit, money(Math.round((base.monthlyExpenses * draft.spending) / 100))],
                ]}
              />
              {estimate && (
                <details className="econ-details" open={teaching}>
                  <summary>{t.ministry.preview}</summary>
                  <Ledger
                    rows={[
                      [l.income, money(revenue(estimate.b))],
                      [l.services, money(estimate.b.services - science)],
                      [l.research, money(science)],
                      [l.benefits, money(estimate.b.benefits ?? 0)],
                      [l.reserve, money(estimate.b.reserve ?? 0)],
                      [l.tabs.industry, money(estimate.industry)],
                      [l.infrastructure, money(estimate.infrastructure)],
                    ]}
                  />
                  <p className="form-hint">{t.ministry.estimateNote}</p>
                </details>
              )}
            </>
          ) : (
            draft.industryShare + draft.infrastructureShare > 100 && (
              <p role="alert" className="replace-note">
                {l.invalidShares}
              </p>
            )
          )}
          <p className="form-hint">{l.applyHint}</p>
          <button
            className="primary"
            disabled={
              disabled ||
              !valid ||
              (!teaching && fields.every(([key]) => draft[key] === e.policy[key]))
            }
          >
            {teaching ? t.ministry.keep : l.apply}
          </button>
        </form>
      </Panel>
      <Panel title={l.execution} icon={<ReceiptText />}>
        <Ledger
          rows={[
            [l.metrics.treasury, money(e.treasury)],
            [l.metrics.debt, money(e.debt)],
            [l.debtLimit, money(debtLimit(world.player, e))],
          ]}
        />
        {b ? (
          <>
            <h3>
              {l.income} · {money(revenue(b))}
            </h3>
            <Ledger
              rows={(['wages', 'profits', 'dividends'] as const).map((k) => [
                l[k],
                money(b[k] ?? 0),
              ])}
            />
            <h3>
              {l.expenses} · {money(outlay(b))}
            </h3>
            <Ledger
              rows={(
                [
                  'services',
                  'research',
                  'benefits',
                  'reserve',
                  'industryUpkeep',
                  'infrastructureUpkeep',
                  'industryWorks',
                  'infrastructureWorks',
                  'interest',
                  'refunds',
                ] as const
              ).map((k) => [l[k], money(b[k] ?? 0)])}
            />
            <h3>{l.financing}</h3>
            <Ledger
              rows={[
                [l.metrics.balance, money(revenue(b) - outlay(b))],
                [l.deficit, money(Math.max(0, outlay(b) - revenue(b)))],
                [l.borrowed, money(b.borrowed)],
                [l.repaid, money(b.repaid)],
                [l.unspent, money(b.planned - outlay(b) + b.refunds)],
                [l.openingCash, money(b.openingCash)],
                [l.closingCash, money(e.treasury)],
              ]}
            />
          </>
        ) : (
          <PeriodNote />
        )}
        <button className="secondary" onClick={ledger}>
          {l.viewLedger}
        </button>
      </Panel>
    </div>
  )
}
