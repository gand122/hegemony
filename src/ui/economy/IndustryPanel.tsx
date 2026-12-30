import { useState } from 'react'
import { Factory, HardHat, Layers3 } from 'lucide-react'
import { pairs, sectors, type Recipe } from '../../data/industries'
import { dateLabel, money, number, t } from '../../i18n'
import { bonus } from '../../engine/science/rules'
import { projectBlock } from '../../engine/economy/decisions'
import { duration, requirements, references, ratedCycles } from '../../engine/economy/scenario'
import type { Ownership, Target, Work } from '../../engine/economy/model'
import { Ledger, Panel, targetName, type EconomicProps } from './shared'

const materials = (items: Recipe['inputs']) =>
  pairs(items)
    .map(([g, q]) => t.eco.goods[g] + ' × ' + q)
    .join(' · ')
export function IndustryPanel({
  world,
  disabled,
  decide,
  initial,
}: EconomicProps & { initial: Target | undefined }) {
  const [target, setTarget] = useState<Target>(initial ?? 'metallurgy')
  const [kind, setKind] = useState<Work>('build')
  const [owner, setOwner] = useState<Ownership>('public')
  const e = world.countries[world.player].economy,
    l = t.eco
  const road = target === 'infrastructure',
    actualKind = road ? 'build' : kind
  const actualOwner = road || actualKind === 'modernize' ? 'public' : owner
  const req = requirements(world.player, target, actualKind),
    publicCost = actualOwner === 'public' ? req.cash : Math.ceil(req.cash / 2)
  const blocked = projectBlock(world, target, actualOwner, actualKind)
  const plant = road ? null : e.plants[target]
  const limit = plant?.constraint
  const why = limit
    ? limit in l.limits
      ? l.limits[limit as keyof typeof l.limits]
      : l.goods[limit as keyof typeof l.goods]
    : ''
  return (
    <>
      <div className="econ-columns">
        <Panel title={l.industrial} icon={<Factory />}>
          <div className="econ-scroll">
            <table>
              <thead>
                <tr>
                  <th>{l.sector}</th>
                  <th>{l.state}</th>
                  <th>{l.private}</th>
                  <th>{l.utilisation}</th>
                </tr>
              </thead>
              <tbody>
                {sectors.map((s) => (
                  <tr key={s} className={target === s ? 'chosen-row' : ''}>
                    <td>
                      <button
                        className="table-link"
                        aria-pressed={target === s}
                        onClick={() => setTarget(s)}
                      >
                        {l.sectors[s]}
                      </button>
                    </td>
                    <td>{e.plants[s].public}</td>
                    <td>{e.plants[s].private}</td>
                    <td>
                      {e.plants[s].capacity
                        ? number((100 * e.plants[s].batches) / e.plants[s].capacity) + ' %'
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Ledger
            rows={[
              [l.infrastructureLevel, e.infrastructure + ' / 100'],
              [l.privateCapital, money(e.privateCapital)],
            ]}
          />
        </Panel>
        <Panel title={l.project} icon={<HardHat />}>
          <form
            onSubmit={(ev) => {
              ev.preventDefault()
              if (!blocked)
                void decide({ type: 'orderWorks', target, owner: actualOwner, kind: actualKind })
            }}
          >
            <div className="econ-fields">
              <label>
                {l.target}
                <select value={target} onChange={(ev) => setTarget(ev.target.value as Target)}>
                  {([...sectors, 'infrastructure'] as Target[]).map((s) => (
                    <option key={s} value={s}>
                      {targetName(s)}
                    </option>
                  ))}
                </select>
              </label>
              {!road && (
                <label>
                  {l.work}
                  <select value={kind} onChange={(ev) => setKind(ev.target.value as Work)}>
                    <option value="build">{l.build}</option>
                    <option value="modernize">{l.modernize}</option>
                  </select>
                </label>
              )}
              {!road && kind === 'build' && (
                <label>
                  {l.ownership}
                  <select value={owner} onChange={(ev) => setOwner(ev.target.value as Ownership)}>
                    <option value="public">{l.publicOwner}</option>
                    <option value="private">{l.privateOwner}</option>
                  </select>
                </label>
              )}
            </div>
            <Ledger
              rows={[
                [l.stages, duration(target, actualKind) + ' × 1 ' + l.months],
                [l.stateCost, money(publicCost)],
                [l.privateCost, money(req.cash - publicCost)],
                [l.crew, number(req.crew)],
                [l.inputs, materials(req.materials)],
                [l.capacityAfter, road ? l.road : kind === 'modernize' ? l.retrofit : l.newPlant],
              ]}
            />
            <p className="form-hint">{l.timeHint}</p>
            {blocked && <p className="replace-note">{l.blocks[blocked]}</p>}
            <button className="primary" disabled={disabled || !!blocked}>
              {l.launch}
            </button>
          </form>
        </Panel>
      </div>
      <div className="econ-columns">
        <Panel title={l.queueTitle} icon={<HardHat />}>
          {e.projects.length ? (
            <>
              <ol className="econ-orders">
                {e.projects.map((p) => (
                  <li key={p.id}>
                    <div>
                      <strong>
                        {targetName(p.target)} · {l[p.kind]}
                      </strong>
                      <span>
                        {p.status === 'queued'
                          ? l.firstPeriod + ' ' + dateLabel(p.firstTurn - 1)
                          : l.projectStatus[p.status]}{' '}
                        {p.missing && '· ' + l.goods[p.missing]} · {p.stages} /{' '}
                        {duration(p.target, p.kind)} ·{' '}
                        {p.owner === 'public' ? l.publicOwner : l.privateOwner}
                      </span>
                      <progress
                        value={p.stages}
                        max={duration(p.target, p.kind)}
                        aria-label={l.stages}
                      />
                    </div>
                    <button
                      className="text-btn"
                      disabled={disabled}
                      onClick={() => void decide({ type: 'cancelWorks', project: p.id })}
                    >
                      {l.cancelProject}
                    </button>
                  </li>
                ))}
              </ol>
              <p className="form-hint">{l.cancelHint}</p>
            </>
          ) : (
            <p className="form-hint">{l.noProjects}</p>
          )}
        </Panel>
        {!road && plant && (
          <Panel title={l.recipes + ' · ' + targetName(target)} icon={<Layers3 />}>
            <Ledger
              rows={[
                [
                  l.installed,
                  number(
                    (ratedCycles(plant) + bonus(world.science[world.player], 'capacity', target)) *
                      references[world.player].lines[target].length
                  ),
                ],
                [l.cycles, e.budget ? plant.batches + ' / ' + plant.capacity : '—'],
                [l.workers, number(plant.workers)],
                [l.modernized, number(plant.modernized)],
                [l.constraint, e.budget ? why : '—'],
              ]}
            />
            <h3>{l.unitCycle}</h3>
            {references[world.player].lines[target].map((line, i) => (
              <div key={i} className="econ-recipe">
                <small>
                  {l.cycles} · {plant.lineBatches[i]}
                </small>
                <small>{l.inputs}</small>
                <p>{materials(line.inputs) || l.noInputs}</p>
                <small>{l.outputs}</small>
                <strong>{materials(line.outputs)}</strong>
              </div>
            ))}
          </Panel>
        )}
      </div>
      {world.history.some((point) => point.completions.length > 0) && (
        <Panel title={l.commissioned} icon={<Factory />}>
          <ul className="econ-orders">
            {world.history
              .filter((point) => point.completions.length > 0)
              .slice()
              .reverse()
              .map((point) => (
                <li key={point.turn}>
                  <strong>{dateLabel(point.turn - 1)}</strong>
                  <span>
                    {point.completions
                      .map((p) => targetName(p.target) + ' · ' + l[p.kind])
                      .join(', ')}
                  </span>
                </li>
              ))}
          </ul>
        </Panel>
      )}
    </>
  )
}
