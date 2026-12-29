import { ArrowRight, ChartNoAxesCombined, Globe2, Users } from 'lucide-react'
import { groups } from '../../data/politics'
import { planBudget } from '../../engine/economy/budget'
import { attractiveness, investmentClimate, mobilization } from '../../engine/politics/links'
import { groupSizes, influence } from '../../engine/politics/scenario'
import { dateLabel, money, number, t } from '../../i18n'
import { Ledger, Panel, percent } from '../economy/shared'
import { Bar, Change, l, signed, type Props } from './shared'
import './society.css'

export function Society({ world, p, turn, visit }: Props) {
  const id = world.player
  const { population, economy } = world.countries[id]
  const sizes = groupSizes(id, population)
  const power = influence(id, p)
  const closed = turn > world.politicalStartTurn
  const firstYear = Math.floor(world.politicalStartTurn / 12)
  const hasMigration = Math.floor(turn / 12) > firstYear
  const planned = planBudget(id, economy, world.seed, turn + 1, p)
  const budget = economy.budget
  return (
    <div className="econ-columns">
      <Panel title={l.socialGroups} icon={<Users />}>
        <div className="civic-trust">
          <div>
            <span>{l.trust}</span>
            <strong>
              {p.trust} <small>/ 100</small>
            </strong>
            {closed && <Change n={p.trust - p.previousTrust} />}
          </div>
          <div>
            <span>{l.polarization}</span>
            <strong>
              {p.polarization} <small>/ 100</small>
            </strong>
          </div>
        </div>
        <p className="form-hint">
          {l.trustNote} {closed ? l.contributionHint : l.reasonsHint}
        </p>
        <ul className="civic-groups">
          {groups.map((key) => {
            const { approval, before, reason } = p.groups[key]
            const delta = approval - before
            const weight = sizes[key] / Math.max(1, population)
            return (
              <li key={key}>
                <div>
                  <h3>{l.groups[key]}</h3>
                  <p>
                    {number(sizes[key])} {l.persons} · {l.influence} {power[key]} %
                  </p>
                  <p className="civic-interests">{l.interests[key]}</p>
                </div>
                <div>
                  <div className="civic-approval">
                    {l.support} <strong>{approval} / 100</strong>
                    {closed && <Change n={delta} />}
                  </div>
                  <Bar value={approval} color={approval < 40 ? '#e19a84' : '#9dceb3'} />
                  {closed && (
                    <>
                      <p>{delta ? l.reason + ' · ' + l.factors[reason] : l.unchanged}</p>
                      {delta !== 0 && (
                        <p>
                          {l.contribution} · {signed(delta * weight)} {l.pointsShort}
                        </p>
                      )}
                    </>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
        <p className="form-hint">
          {l.actual} {l.polarizationNote}
        </p>
      </Panel>
      <div className="econ-stack">
        <Panel title={l.transmission} icon={<Globe2 />}>
          <Ledger
            rows={[
              [l.investment, investmentClimate(p) + ' / 100'],
              [t.eco.privateCapital, money(economy.privateCapital)],
              [l.nextCapital, money(planned.retained)],
              [l.standing, p.standing + ' / 100'],
              [l.attraction, attractiveness(world, id) + ' / 100'],
              [
                l.migration,
                hasMigration
                  ? signed(p.migration) + ' ' + l.persons
                  : l.firstMigration + ' · ' + dateLabel(12 * (firstYear + 1)),
              ],
              [l.mobilization, number(mobilization(world, id)) + ' ' + l.persons],
            ]}
          />
          <p className="form-hint">{l.linksHelp}</p>
          <p className="form-hint">{l.capitalHint}</p>
        </Panel>
        <Panel title={l.signals} icon={<ChartNoAxesCombined />}>
          {closed && budget ? (
            <Ledger
              rows={[
                [t.eco.metrics.unemployment, percent(economy.unemployment)],
                [t.eco.metrics.growth, percent(economy.growth)],
                [t.eco.metrics.inflation, percent(economy.inflation)],
                [t.eco.services, money(budget.services)],
                [t.eco.research, money(budget.research ?? 0)],
                [t.eco.benefits, money(budget.benefits ?? 0)],
                [t.eco.reserve, money(budget.reserve ?? 0)],
                [t.eco.interest, money(budget.interest)],
              ]}
            />
          ) : (
            <p className="form-hint">{l.reasonsHint}</p>
          )}
          <button type="button" className="secondary wide" onClick={() => visit('budget')}>
            {l.toBudget}
            <ArrowRight size={15} />
          </button>
        </Panel>
      </div>
    </div>
  )
}
