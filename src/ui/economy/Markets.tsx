import { useState } from 'react'
import { Boxes, Layers3, Zap } from 'lucide-react'
import { goodIds, type Good } from '../../data/resources'
import { money, number, t } from '../../i18n'
import type { World } from '../../engine/model'
import { Ledger, Panel, PeriodNote } from './shared'

export function Markets({ world, initial }: { world: World; initial: Good | undefined }) {
  const [chosen, setChosen] = useState<Good>(initial ?? 'electricity')
  const c = world.countries[world.player],
    e = c.economy,
    l = t.eco
  const m = e.market[chosen],
    power = e.market.electricity
  const use = power.consumed + power.industrial + power.building + power.shipping + power.exports
  return (
    <div className="econ-columns">
      <Panel title={l.markets} icon={<Boxes />}>
        <div className="econ-scroll">
          <table>
            <thead>
              <tr>
                {[l.resource, l.price, l.stock, l.demand, l.offer].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {goodIds.map((g) => {
                const row = e.market[g]
                return (
                  <tr key={g} className={g === chosen ? 'chosen-row' : ''}>
                    <td>
                      <button
                        className="table-link"
                        aria-pressed={g === chosen}
                        onClick={() => setChosen(g)}
                      >
                        {l.goods[g]}
                      </button>
                    </td>
                    <td>{row.price}</td>
                    <td>{number(row.stock)}</td>
                    <td>{e.budget ? number(row.demand) : '—'}</td>
                    <td>{e.budget ? number(row.opening + row.produced + row.imports) : '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Panel>
      <div className="econ-stack">
        <Panel title={l.energy} icon={<Zap />}>
          <Ledger
            rows={[
              [l.produced, number(power.produced) + ' ' + l.lots],
              [l.totalUse, number(power.demand)],
              [l.served, number(use)],
              [l.unmet, number(Math.max(0, power.demand - use))],
              [l.imports, number(power.imports)],
              [l.exports, number(power.exports)],
              [t.energyReserve, c.resources.energyReserve + ' / 100'],
            ]}
          />
          {!e.budget && <PeriodNote />}
        </Panel>
        <Panel title={l.material + ' · ' + l.goods[chosen]} icon={<Layers3 />}>
          <Ledger
            rows={[
              [l.opening, number(m.opening)],
              [l.produced, number(m.produced)],
              [l.imports, number(m.imports)],
              [l.industrialUse, number(m.industrial)],
              [
                l.buildingUse,
                number(
                  m.building -
                    (chosen === 'equipment' ? world.science[world.player].last.equipment : 0)
                ),
              ],
              ...(chosen === 'equipment'
                ? [
                    [l.scienceUse, number(world.science[world.player].last.equipment)] as [
                      string,
                      string,
                    ],
                  ]
                : []),
              [l.shippingUse, number(m.shipping)],
              [l.consumed, number(m.consumed)],
              [l.exports, number(m.exports)],
              [l.discarded, number(m.discarded)],
              [l.closing, number(m.stock)],
              [l.priceFrom, money(m.previousPrice)],
              [l.priceNow, money(m.price)],
            ]}
          />
          <p className="form-hint">{l.priceHint}</p>
        </Panel>
      </div>
    </div>
  )
}
