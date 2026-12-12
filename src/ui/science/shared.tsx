import { t } from '../../i18n'
import { technologyIds, type Tech } from '../../data/technologies'
import type { World } from '../../engine/model'
import type { ScienceAction } from '../../engine/science/model'
import type { Visit } from '../economy/Briefing'
import { block, fundingPlan, forecastLimit } from '../../engine/science/rules'
export const l = t.research
export type Tab = keyof typeof l.tabs
export interface Props {
  world: World
  selected: Tech
  choose: (t: Tech) => void
  open: (tab: Tab) => void
  visit: Visit
  send: (action: ScienceAction) => Promise<boolean>
  disabled: boolean
}
export function Selector({ selected, choose }: Pick<Props, 'selected' | 'choose'>) {
  return (
    <select
      value={selected}
      aria-label={l.program}
      onChange={(ev) => choose(ev.target.value as Tech)}
    >
      {technologyIds.map((tech) => (
        <option value={tech} key={tech}>
          {l.names[tech]}
        </option>
      ))}
    </select>
  )
}
export function obstruction(w: World, tech: Tech) {
  return (
    block(w, w.player, tech) ??
    (fundingPlan(w, w.player, forecastLimit(w, w.player), tech).research === 0 ? 'funding' : null)
  )
}
