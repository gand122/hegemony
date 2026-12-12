import { signals } from '../../engine/government/advisor'
import { useState } from 'react'
import { Activity, ChartNoAxesCombined, Users } from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { dateLabel, money, number, t } from '../../i18n'
import type { World } from '../../engine/model'
import type { EconomicPoint } from '../../engine/economy/model'
import { Ledger, Panel, percent, PeriodNote } from './shared'

type Metric = Exclude<keyof EconomicPoint, 'turn' | 'completions' | 'causes'>
const rates: Metric[] = ['growth', 'inflation', 'unemployment', 'importShare']
function format(metric: Metric, value: number) {
  return rates.includes(metric) ? percent(value) : money(value)
}
export function Summary({ world }: { world: World }) {
  const [metric, setMetric] = useState<Metric>('gdp'),
    [range, setRange] = useState(12)
  const [pickedTurn, setPickedTurn] = useState(0)
  const point = world.history.find((row) => row.turn === pickedTurn) ?? world.history.at(-1)
  const c = world.countries[world.player],
    e = c.economy,
    l = t.eco
  const indicators = signals(world)
  const yearAgo = world.history.at(-13)
  const yearlyGrowth = yearAgo?.gdp
    ? number(100 * (e.gdp / yearAgo.gdp - 1)) + ' % ' + l.yearOverYear
    : l.previousMonth
  const series = world.history
    .slice(-range)
    .map((row) => ({ ...row, period: dateLabel(row.turn - 1) }))
  return (
    <>
      <dl className="econ-kpis">
        {[
          [l.metrics.gdp, money(e.gdp), l.annual],
          [l.metrics.growth, e.budget ? percent(e.growth) : '—', yearlyGrowth],
          [
            l.metrics.inflation,
            e.budget ? percent(e.inflation) : '—',
            l.priceIndex + ' ' + number(e.cpi / 100),
          ],
          [
            l.metrics.unemployment,
            percent(e.unemployment),
            number(e.workforce - e.employed) + ' ' + l.jobless.toLowerCase(),
          ],
        ].map(([label, value, note]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
            <small>{note}</small>
          </div>
        ))}
      </dl>
      <div className="econ-columns">
        <Panel title={l.trends} icon={<ChartNoAxesCombined />}>
          <div className="econ-fields">
            <label>
              {l.indicators}
              <select value={metric} onChange={(ev) => setMetric(ev.target.value as Metric)}>
                {(Object.keys(l.metrics) as Metric[]).map((k) => (
                  <option key={k} value={k}>
                    {l.metrics[k]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {l.range}
              <select value={range} onChange={(ev) => setRange(Number(ev.target.value))}>
                <option value={12}>{l.months12}</option>
                <option value={36}>{l.months36}</option>
                <option value={120}>{l.months120}</option>
              </select>
            </label>
          </div>
          {series.length ? (
            <div className="econ-chart" role="img" aria-label={l.metrics[metric]}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series} margin={{ top: 12, bottom: 3, left: 4, right: 12 }}>
                  <CartesianGrid stroke="#374039" vertical={false} strokeDasharray="3 5" />
                  <XAxis
                    dataKey="period"
                    tick={{ fill: '#a2aaa0', fontSize: 10 }}
                    minTickGap={44}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    width={72}
                    domain={['auto', 'auto']}
                    tickFormatter={(v) => format(metric, Number(v)).replaceAll(' ', '\u00a0')}
                    tick={{ fill: '#a2aaa0', fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(v) => [format(metric, Number(v)), l.metrics[metric]]}
                    contentStyle={{ background: '#202722', borderColor: '#495246' }}
                  />
                  <Area
                    type="linear"
                    dataKey={metric}
                    stroke="#e7b463"
                    fill="#795d37"
                    fillOpacity={0.32}
                    dot={series.length === 1}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="econ-empty">{l.chartEmpty}</p>
          )}
          {series.length > 0 && (
            <details className="econ-details">
              <summary>
                {l.archive} · {series.length}
              </summary>
              <div className="econ-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{l.period}</th>
                      <th>{l.metrics[metric]}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {series
                      .slice()
                      .reverse()
                      .map((r) => (
                        <tr key={r.turn}>
                          <td>{r.period}</td>
                          <td>{format(metric, r[metric])}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </details>
          )}
        </Panel>
        <Panel title={l.labour} icon={<Users />}>
          <Ledger
            rows={[
              [l.population, number(c.population)],
              [l.workforce, number(e.workforce)],
              [l.employed, number(e.employed)],
              [l.jobless, number(e.workforce - e.employed)],
              [l.servicesJobs, number(e.servicesJobs)],
              [l.industrialJobs, e.budget ? number(e.employed - e.servicesJobs - e.builders) : '—'],
              [l.builders, number(e.builders)],
              [l.specialists, number(e.specialists)],
            ]}
          />
        </Panel>
      </div>
      <Panel title={t.ministry.signals}>
        <Ledger
          rows={[
            [t.ministry.indicators.living, indicators.living + ' / 100'],
            [l.metrics.importShare, percent(indicators.importShare)],
            [l.goods.chips, number(indicators.chipOutput) + ' ' + l.lots],
            [l.goods.defence, number(indicators.defenceOutput) + ' ' + l.lots],
          ]}
        />
        <p className="form-hint">{t.ministry.signalNote}</p>
      </Panel>
      <Panel title={l.reasons} icon={<Activity />}>
        {point ? (
          <>
            <div className="econ-fields">
              <label>
                {l.archivePeriod}
                <select
                  value={point.turn}
                  onChange={(ev) => setPickedTurn(Number(ev.target.value))}
                >
                  {world.history
                    .slice()
                    .reverse()
                    .map((row) => (
                      <option key={row.turn} value={row.turn}>
                        {dateLabel(row.turn - 1)}
                      </option>
                    ))}
                </select>
              </label>
            </div>
            <Ledger
              rows={[
                [l.impactIndustry, money(point.causes.industry)],
                [l.impactServices, money(point.causes.services)],
                [l.jobsChange, number(point.causes.jobs)],
                [
                  l.priceImpact,
                  point.causes.priceEffect
                    ? l.goods[point.causes.priceGood] +
                      ' · ' +
                      number(point.causes.priceEffect / 100) +
                      ' ' +
                      l.pp
                    : l.unchanged,
                ],
              ]}
            />
            <p className="form-hint">{l.gdpRule}</p>
          </>
        ) : (
          <PeriodNote />
        )}
      </Panel>
    </>
  )
}
