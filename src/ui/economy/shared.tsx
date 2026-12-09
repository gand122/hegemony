import type { ReactNode } from 'react'
import type { GameCommand } from '../../engine/commands'
import type { World } from '../../engine/model'
import { number, t } from '../../i18n'
import type { Target } from '../../engine/economy/model'

type Decision = Extract<GameCommand, { serial: number }>
type WithoutSerial<T> = T extends Decision ? Omit<T, 'serial'> : never
export interface EconomicProps {
  world: World
  disabled: boolean
  decide: (cmd: WithoutSerial<Decision>) => Promise<boolean>
}
export const percent = (bp: number) => number(bp / 100) + ' %'
export const targetName = (s: Target) =>
  s === 'infrastructure' ? t.eco.infrastructure : t.eco.sectors[s]
export function Panel({
  title,
  icon,
  children,
}: {
  title: string
  icon?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="panel econ-panel" aria-label={title}>
      <div className="panel-head">
        <h2>
          {icon}
          {title}
        </h2>
      </div>
      <div className="econ-body">{children}</div>
    </section>
  )
}
export function Ledger({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="detail-list econ-ledger">
      {rows.map(([title, value]) => (
        <div key={title}>
          <dt>{title}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}
export function PeriodNote() {
  return <p className="form-hint">{t.eco.first}</p>
}
