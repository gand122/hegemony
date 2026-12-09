import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { monthIndex } from '../engine/calendar'
import { countries } from '../data/countries'
import type { World } from '../engine/model'
import { dateLabel, money, t } from '../i18n'

export default function Finances({ world }: { world: World }) {
  const last = world.reports.at(-1)
  const first = world.reports[0]
  const points = first
    ? [
        { date: dateLabel(first.turn - 1), value: first.opening },
        ...world.reports.map((r) => ({ date: dateLabel(r.turn), value: r.closing })),
      ]
    : []
  return (
    <div className="dialog-content finances">
      <p className="eyebrow">
        {t.countries[world.player].name} · {t.accounting}
      </p>
      <h3>{money(world.countries[world.player].economy.treasury)}</h3>
      <span className="subtle">
        {t.treasury} · {dateLabel(monthIndex(world.date))}
      </span>
      {last ? (
        <>
          <div className="finance-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={points} margin={{ left: 3, right: 12, top: 14, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="#363e38" strokeDasharray="3 5" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 10, fill: '#a9b0a7' }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={45}
                />
                <YAxis hide domain={['dataMin', 'dataMax']} />
                <Tooltip
                  formatter={(v) => [money(Number(v)), t.treasury]}
                  contentStyle={{ background: '#202722', borderColor: '#495246' }}
                />
                <Area
                  dataKey="value"
                  type="linear"
                  stroke="#e4b56d"
                  fill="#795d37"
                  fillOpacity={0.3}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <p className="form-caption">
            {t.ledger} · {dateLabel(last.turn - 1)}
          </p>
          <dl className="detail-list">
            {[
              [t.income, last.income],
              [t.spending, last.spent],
              [t.balance, last.closing - last.opening],
              ...(last.borrowed ? [[t.eco.borrowed, last.borrowed]] : []),
              ...(last.repaid ? [[t.eco.repaid, last.repaid]] : []),
            ].map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{money(Number(v))}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : (
        <>
          <p className="empty-note">{t.noHistory}</p>
          <dl className="detail-list">
            <div>
              <dt>{t.baseRevenue}</dt>
              <dd>{money(countries[world.player].monthlyRevenue)}</dd>
            </div>
            <div>
              <dt>{t.plannedExpenses}</dt>
              <dd>
                {money(
                  Math.round(
                    (countries[world.player].monthlyExpenses *
                      world.countries[world.player].economy.policy.spending) /
                      100
                  )
                )}
              </dd>
            </div>
          </dl>
        </>
      )}
      <p className="data-note">{t.gameData}</p>
    </div>
  )
}
