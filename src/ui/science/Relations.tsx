import {
  Globe,
  FileSignature,
  Handshake,
  ShieldCheck,
  ArrowRight,
  ChartNoAxesColumn,
} from 'lucide-react'
import { money, t } from '../../i18n'
import { countryIds, type CountryId } from '../../data/countries'
import { technologyIds } from '../../data/technologies'
import { cooperation } from '../../engine/politics/links'
import { fee, metrics, dealBlock } from '../../engine/science/rules'
import { FlagImage } from '../Dossier'
import { Ledger, Panel } from '../economy/shared'
import { Wiki } from '../economy/Wiki'
import { l, Selector, type Props } from './shared'
type PairProps = Props & { partner: CountryId; pick: (id: CountryId) => void }
const name = (id: CountryId) => t.countries[id].name
export function Partners({
  world: w,
  partner,
  pick,
  selected: tech,
  choose,
  send,
  disabled,
  visit,
}: PairProps) {
  const id = w.player,
    s = w.science[id],
    other = w.science[partner],
    p = s.progress[tech]
  const joint = dealBlock(w, tech, partner, 'joint')
  const license = dealBlock(w, tech, partner, 'license')
  const restricted = s.controls.includes(partner)
  return (
    <div className="econ-stack">
      <section className="panel partner-select">
        <Globe />
        <div>
          <b>{l.foreign}</b>
          <p>{l.partnersHint}</p>
        </div>
        <label>
          {l.program}
          <Selector selected={tech} choose={choose} />
        </label>
        <label>
          {l.partner}
          <select
            aria-label={l.partner}
            value={partner}
            onChange={(e) => pick(e.target.value as CountryId)}
          >
            {countryIds
              .filter((k) => k !== id)
              .map((k) => (
                <option key={k} value={k}>
                  {name(k)} · {l.stage[w.science[k].progress[tech].stage]}
                </option>
              ))}
          </select>
        </label>
      </section>
      <div className="lab-relations">
        <Panel title={l.joint} icon={<Handshake />}>
          <p>{l.jointTip}</p>
          {s.joint ? (
            <>
              <h3>
                {name(s.joint.partner)} · {l.names[s.joint.tech]}
              </h3>
              <button
                className="secondary"
                disabled={disabled}
                onClick={() => void send({ kind: 'endJoint' })}
              >
                {l.stop}
              </button>
            </>
          ) : (
            <>
              <Ledger
                rows={[
                  [
                    l.forecast,
                    '+' +
                      Math.max(0, Math.round(other.education / 3) + cooperation(w, id, partner)) +
                      ' ' +
                      t.eco.pp,
                  ],
                  [l.migration, s.migration],
                ]}
              />
              {joint && <p className="lab-warning">{l.reasons[joint]}</p>}
              <button
                className="primary"
                disabled={disabled || !!joint}
                onClick={() => void send({ kind: 'joint', tech, partner })}
              >
                {l.sign}
              </button>
            </>
          )}
        </Panel>
        <Panel title={l.license} icon={<FileSignature />}>
          <p>
            {l.licenseTip} <Wiki topic="license" />
          </p>
          <Ledger
            rows={[
              [l.price, money(fee(tech))],
              [l.currencies, money(w.countries[id].economy.fx)],
            ]}
          />
          {p.licensor && (
            <h3>
              {l.owned} · {name(p.licensor)}
            </h3>
          )}
          {s.purchase ? (
            <>
              <h3>
                {l.pending} · {name(s.purchase.partner)} · {l.names[s.purchase.tech]} ·{' '}
                {money(fee(s.purchase.tech))}
              </h3>
              <button
                className="secondary"
                disabled={disabled}
                onClick={() => void send({ kind: 'cancelLicense' })}
              >
                {l.cancelLicense}
              </button>
            </>
          ) : (
            !p.licensor && (
              <>
                {license && <p className="lab-warning">{l.reasons[license]}</p>}
                <button
                  className="primary"
                  disabled={disabled || !!license}
                  onClick={() => void send({ kind: 'license', partner, tech })}
                >
                  {l.orderLicense}
                </button>
              </>
            )
          )}
          <p>{l.purchaseTip}</p>
        </Panel>
        <Panel title={l.controls} icon={<ShieldCheck />}>
          <p>{l.controlTip}</p>
          <Ledger
            rows={[
              [l.outgoing, restricted ? l.restricted : l.noLimit],
              [l.incoming, other.controls.includes(id) ? l.restricted : l.noLimit],
              [l.stock, w.countries[id].economy.market.equipment.stock],
            ]}
          />
          <button
            className="secondary"
            disabled={disabled}
            onClick={() => void send({ kind: 'control', partner, restricted: !restricted })}
          >
            {restricted ? l.allow : l.restrict}
          </button>
          <button className="brief-link" onClick={() => visit('trade', 'equipment')}>
            {l.buy}
            <ArrowRight size={15} />
          </button>
        </Panel>
      </div>
    </div>
  )
}
export function Ranking({ world: w, partner, pick, choose, open }: PairProps) {
  const ranked = countryIds
    .map((id) => ({ id, ...metrics(w, id) }))
    .sort((a, b) => b.potential - a.potential)
  return (
    <div className="econ-columns">
      <Panel title={l.comparison} icon={<ChartNoAxesColumn />}>
        <p>{l.rankTip}</p>
        <div className="econ-scroll">
          <table className="tech-ranking">
            <thead>
              <tr>
                {[l.nation, l.index, l.techIndex, l.educationShort, l.labsShort, l.deployed].map(
                  (x) => (
                    <th key={x}>{x}</th>
                  )
                )}
              </tr>
            </thead>
            <tbody>
              {ranked.map(({ id, potential }) => {
                const s = w.science[id]
                return (
                  <tr
                    key={id}
                    className={id === partner ? 'chosen-row' : id === w.player ? 'own-row' : ''}
                  >
                    <td>
                      {id === w.player ? (
                        <b>
                          <FlagImage id={id} />
                          {name(id)}
                        </b>
                      ) : (
                        <button aria-pressed={id === partner} onClick={() => pick(id)}>
                          <FlagImage id={id} />
                          {name(id)}
                        </button>
                      )}
                    </td>
                    <td>
                      <div className="country-score">
                        <progress max="100" value={potential} />
                        {potential}
                      </div>
                    </td>
                    <td>{w.countries[id].technologyPotential}</td>
                    <td>{s.education}</td>
                    <td>{s.labs}</td>
                    <td>{technologyIds.filter((t) => s.progress[t].stage === 4).length}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Panel>
      <Panel title={l.versus} icon={<Globe />}>
        <div className="econ-scroll">
          <table className="country-compare">
            <thead>
              <tr>
                <th>{l.program}</th>
                <th>{name(w.player)}</th>
                <th>{name(partner)}</th>
              </tr>
            </thead>
            <tbody>
              {technologyIds.map((tech) => (
                <tr key={tech}>
                  <td>
                    <button
                      className="table-link"
                      onClick={() => {
                        choose(tech)
                        open('partners')
                      }}
                    >
                      {l.names[tech]}
                    </button>
                  </td>
                  {[w.player, partner].map((id) => (
                    <td key={id}>{l.stage[w.science[id].progress[tech].stage]}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button className="secondary" onClick={() => open('partners')}>
          {l.openPartners}
          <ArrowRight size={14} />
        </button>
      </Panel>
    </div>
  )
}
