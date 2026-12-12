import { useEffect, useRef } from 'react'
import {
  Atom,
  Satellite,
  BrainCircuit,
  Cpu,
  Network,
  Factory,
  Leaf,
  Sprout,
  Boxes,
  Server,
  BatteryCharging,
  ShieldCheck,
  Truck,
  Workflow,
  Wind,
  Sun,
  RadioTower,
  LockKeyhole,
  Bot,
  Plane,
  Flame,
  Zap,
  Check,
  Plus,
  ChevronRight,
  Globe,
  ArrowUp,
  ArrowRight,
} from 'lucide-react'
import { catalog, technologyIds, type Tech } from '../../data/technologies'
import {
  canQueue,
  block,
  checks,
  missing,
  requirements,
  cost,
  forecastLimit,
  fundingPlan,
  benefit,
} from '../../engine/science/rules'
import { money, t } from '../../i18n'
import { Wiki } from '../economy/Wiki'
import { Selector, l, obstruction, type Props } from './shared'
const icons = {
  networks: RadioTower,
  computing: Server,
  materials: Boxes,
  'smart-grid': Zap,
  bio: Leaf,
  cyber: ShieldCheck,
  ai: BrainCircuit,
  chips: Cpu,
  'efficient-furnace': Flame,
  renewables: Wind,
  agritech: Sprout,
  quantum: Atom,
  robotics: Bot,
  automation: Factory,
  nuclear: Sun,
  storage: BatteryCharging,
  space: Satellite,
  drones: Plane,
  transport: Truck,
  'flex-grid': Network,
}

// Положение следует из глубины графа и порядка каталога. Все координаты в системе SVG.
const depth = (tech: Tech): number =>
  Math.max(0, ...catalog[tech].prerequisites.map((key) => depth(key) + 1))
const columns = l.fields.map((_, i) => technologyIds.filter((t) => depth(t) === i))
function point(t: Tech) {
  const col = depth(t),
    siblings = columns[col]!
  return { x: 110 + col * 260, y: 42 + siblings.indexOf(t) * 84 + (6 - siblings.length) * 42 }
}
function pathTo(tech: Tech): Tech[] {
  return [tech, ...catalog[tech].prerequisites.flatMap(pathTo)]
}
export function Graph(props: Props) {
  const { world, selected, choose } = props
  const s = world.science[world.player]
  const focused = useRef<HTMLButtonElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const chain = pathTo(selected)
  useEffect(() => {
    const el = focused.current,
      box = viewport.current
    if (!el || !box) return
    box.scrollLeft = el.offsetLeft - box.clientWidth / 2
  }, [selected])
  function select(tech: Tech) {
    choose(tech)
    if (window.matchMedia('(max-width: 980px)').matches)
      document.getElementById('program-info')?.scrollIntoView({ block: 'start' })
  }
  const lines = technologyIds.flatMap((to) =>
    catalog[to].prerequisites.map((from) => ({ to, from, active: chain.includes(to) }))
  )
  return (
    <div className="lab-layout">
      <section className="panel research-field" aria-label={l.graph}>
        <div className="panel-head">
          <h2>
            <Workflow />
            {l.graph}
          </h2>
          <Selector selected={selected} choose={select} />
        </div>
        <div className="field-tip">
          <span>{l.graphTip}</span>
          <small>{l.move}</small>
        </div>
        <div className="graph-scroll" ref={viewport}>
          <div className="tech-canvas">
            {l.fields.map((name, i) => (
              <div className="tech-column" key={name} style={{ left: 11 + 26 * i + '%' }}>
                {'0' + (i + 1)} · {name}
              </div>
            ))}
            <div className="tech-network">
              <svg viewBox="0 0 1000 504" preserveAspectRatio="none" aria-hidden="true">
                {lines
                  .sort((a, b) => Number(a.active) - Number(b.active))
                  .map(({ from, to, active }) => {
                    const a = point(from),
                      b = point(to),
                      x = a.x + 105,
                      end = b.x - 105
                    return (
                      <g
                        key={from + to}
                        className={active ? 'trace' : s.progress[from].stage >= 2 ? 'ready' : ''}
                      >
                        <path
                          d={
                            'M ' +
                            x +
                            ' ' +
                            a.y +
                            ' C ' +
                            (x + 32) +
                            ' ' +
                            a.y +
                            ' ' +
                            (end - 32) +
                            ' ' +
                            b.y +
                            ' ' +
                            end +
                            ' ' +
                            b.y
                          }
                        />
                        <circle cx={x} cy={a.y} r="3" />
                        <circle cx={end} cy={b.y} r="3" />
                      </g>
                    )
                  })}
              </svg>
              {technologyIds.map((tech) => {
                const p = point(tech),
                  Icon = icons[tech],
                  progress = s.progress[tech],
                  index = s.queue.indexOf(tech)
                const status =
                  progress.stage === 4
                    ? 'finished'
                    : index === 0
                      ? obstruction(world, tech)
                        ? 'onHold'
                        : 'active'
                      : index > 0
                        ? 'queued'
                        : block(world, world.player, tech)
                          ? 'locked'
                          : 'available'
                return (
                  <button
                    aria-pressed={selected === tech}
                    ref={selected === tech ? focused : undefined}
                    type="button"
                    className={'tech-node ' + status}
                    key={tech}
                    aria-label={l.names[tech]}
                    onClick={() => select(tech)}
                    style={{ left: p.x / 10 + '%', top: p.y + 'px' }}
                  >
                    <Icon size={18} />
                    <span>{l.names[tech]}</span>
                    <div className="node-level" aria-hidden="true">
                      {l.steps.map((name, i) => (
                        <i key={name} className={i < progress.stage ? 'achieved' : ''} />
                      ))}
                    </div>
                    {status === 'locked' ? (
                      <LockKeyhole size={11} />
                    ) : status === 'finished' ? (
                      <Check size={12} />
                    ) : index >= 0 ? (
                      <small>{index + 1}</small>
                    ) : null}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
        <footer aria-label={l.legend}>
          {(['available', 'locked', 'active', 'onHold', 'finished'] as const).map((k) => (
            <span key={k}>
              <i className={k} />
              {l[k]}
            </span>
          ))}
        </footer>
      </section>
      <Program {...props} />
    </div>
  )
}

function Program({ world: w, selected: tech, choose, disabled, open, send, visit }: Props) {
  const id = w.player,
    s = w.science[id],
    p = s.progress[tech],
    spec = catalog[tech],
    Icon = icons[tech]
  const done = p.stage === 4,
    index = s.queue.indexOf(tech),
    locked = canQueue(w, tech)
  const missingKeys = missing(s, tech, p.stage)
  const problem = obstruction(w, tech)
  const condition = checks(w, id, tech)
  const { capacity } = fundingPlan(w, id, forecastLimit(w, id), tech)
  const amount = cost(tech, p.stage)
  const atStage = p.stage >= 2 ? 3 : 2
  const effect = (level: number) =>
    (spec.effect === 'labour' ? '−' : '+') +
    benefit(tech, level) +
    (['capacity', 'strategic'].includes(spec.effect) ? '' : ' %')
  const unlocks = technologyIds.filter((key) => catalog[key].prerequisites.includes(tech))
  return (
    <section className="panel program-info" id="program-info" aria-label={l.details}>
      <header>
        <span className="insignia">
          <Icon size={22} />
        </span>
        <div>
          <small>{t.eco.sectors[spec.industry]}</small>
          <h2>{l.names[tech]}</h2>
        </div>
        <Wiki topic="research" />
      </header>
      <div className="program-body">
        <div className="maturity">
          {l.steps.map((name, i) => (
            <span key={name} className={p.stage > i ? 'finished' : p.stage === i ? 'current' : ''}>
              {name}
            </span>
          ))}
        </div>
        <h3>{done ? l.finished : l.stage[p.stage + 1]}</h3>
        {!done && (
          <>
            <div className="stage-progress">
              <progress value={p.paid} max={amount} />
              <span>
                {money(p.paid)} / {money(amount)}
              </span>
            </div>
            <div className="science-row">
              <span>{l.total}</span>
              <b>{money(spec.researchCost)}</b>
            </div>
            {!problem && (
              <div className="science-row" title={l.approx}>
                <span>{l.eta}</span>
                <b>
                  ≈ {Math.ceil((amount - p.paid) / capacity)} {l.months}
                </b>
              </div>
            )}
          </>
        )}
        <div className="effect-note">
          <span>{l.effects[spec.effect]}</span>
          <b>
            {l.from} {effect(3)} · {l.to} {effect(4)}
          </b>
        </div>
        <h4>{l.required}</h4>
        {spec.prerequisites.length ? (
          <div className="dependencies">
            {spec.prerequisites.map((key) => (
              <button key={key} onClick={() => choose(key)}>
                {missingKeys.includes(key) ? <LockKeyhole size={13} /> : <Check size={13} />}
                {l.names[key]} · {l.stage[s.progress[key].stage]}
                <ChevronRight size={14} />
              </button>
            ))}
          </div>
        ) : (
          <p>{l.root}</p>
        )}
        {missingKeys.length > 0 && (
          <p>
            {l.needStage} · {l.stage[atStage]}
          </p>
        )}
        {problem && !done && <p className="lab-warning">{l.reasons[problem]}</p>}
        {problem === 'equipment' && (
          <button className="brief-link" onClick={() => visit('trade', 'equipment')}>
            {l.buy}
            <ArrowRight size={14} />
          </button>
        )}
        {(problem === 'labs' || problem === 'teams' || problem === 'funding') && (
          <button className="brief-link" onClick={() => open('funding')}>
            {l.edit}
            <ArrowRight size={14} />
          </button>
        )}
        {problem === 'gdp' && (
          <button className="brief-link" onClick={() => visit('budget')}>
            {l.budget}
            <ArrowRight size={14} />
          </button>
        )}
        {(problem === 'sites' || problem === 'infrastructure') && (
          <button
            className="brief-link"
            onClick={() =>
              visit('industry', undefined, problem === 'sites' ? spec.industry : 'infrastructure')
            }
          >
            {l.order}
            <ArrowRight size={14} />
          </button>
        )}
        {!done && (
          <div className="research-actions">
            {index < 0 ? (
              <button
                className="primary"
                disabled={!!locked || disabled}
                onClick={() => void send({ kind: 'enqueue', tech })}
              >
                <Plus size={16} />
                {locked === 'full' ? l.queueFull : l.add}
              </button>
            ) : index === 0 ? (
              <button className="secondary" onClick={() => open('queue')}>
                {l.tabs.queue} · {s.queue.length}
                <ChevronRight size={14} />
              </button>
            ) : (
              <button
                className="primary"
                disabled={disabled}
                onClick={() => void send({ kind: 'prioritize', tech })}
              >
                <ArrowUp size={15} />
                {l.first}
              </button>
            )}
            <button className="text-btn" onClick={() => open('partners')}>
              <Globe size={14} />
              {l.cooperate}
            </button>
          </div>
        )}
        <details className="lab-details" key={tech} open={!!problem && !done}>
          <summary>{l.conditions}</summary>
          {!done && <p>{l.values}</p>}
          {!done &&
            condition.map((row) => (
              <div key={row.key} className={'science-row ' + (row.ok ? '' : 'missing')}>
                <span>{l.labels[row.key]}</span>
                <b>
                  {row.available} / {row.need}
                </b>
              </div>
            ))}
          <h4>{l.plan}</h4>
          <table className="future-table">
            <thead>
              <tr>
                {l.planColumns.map((col) => (
                  <th key={col}>{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {l.steps.map((name, i) => {
                const need = requirements(tech, i)
                return (
                  <tr key={name}>
                    <td>{name}</td>
                    <td>{cost(tech, i)}</td>
                    <td>{need.sites}</td>
                    <td>{need.equipment}</td>
                    <td>{need.infrastructure}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <p>{l.reserve}</p>
          <p>
            {l.gate} {l.supplyTip} {l.future}
          </p>
        </details>
        {unlocks.length > 0 && (
          <>
            <h4>{l.opens}</h4>
            <div className="dependencies">
              {unlocks.map((key) => (
                <button key={key} onClick={() => choose(key)}>
                  {l.names[key]}
                  <ChevronRight size={14} />
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  )
}
