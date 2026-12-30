import { useState } from 'react'
import {
  BriefcaseBusiness,
  Check,
  Globe2,
  HeartHandshake,
  Landmark,
  Scale,
  ScrollText,
  Wallet,
} from 'lucide-react'
import {
  candidates,
  institutions,
  ministers,
  portfolios,
  type Portfolio,
} from '../../data/politics'
import { cabinetAverage } from '../../engine/politics/links'
import { inOffice } from '../../engine/politics/scenario'
import { Ledger, Panel } from '../economy/shared'
import { Action, Bar, l, type Props } from './shared'
import './society.css'

const icons = { economy: Wallet, society: HeartHandshake, justice: Scale, foreign: Globe2 }
const indicators = ['efficiency', 'corruption', 'freedoms', 'courts', 'parliamentaryPower'] as const
const attributes = ['skill', 'integrity', 'negotiation'] as const

export function Cabinet(ctx: Props) {
  const { p, world } = ctx
  const [portfolio, choose] = useState<Portfolio>('economy')
  const rule = institutions[p.system]
  const executive = inOffice(world)
  return (
    <div className="econ-columns">
      <Panel title={l.cabinet} icon={<BriefcaseBusiness />}>
        <div className="civic-portfolios">
          {portfolios.map((key) => {
            const Icon = icons[key]
            return (
              <button
                type="button"
                key={key}
                aria-pressed={portfolio === key}
                onClick={() => choose(key)}
              >
                <Icon size={18} />
                <span>
                  <strong>{l.portfolios[key]}</strong>
                  <small>{l.candidates[p.cabinet[key]]}</small>
                </span>
              </button>
            )
          })}
        </div>
        <p className="form-hint">{executive ? l.candidateHint : l.blocks.opposition}</p>
        <h3>{l.portfolios[portfolio]}</h3>
        <p className="civic-speciality">{l.specialities[portfolio]}</p>
        <div className="civic-candidates">
          {candidates.map((candidate) => {
            const appointed = candidate === p.cabinet[portfolio]
            return (
              <div role="group" aria-label={l.candidates[candidate]} key={candidate}>
                <div className="civic-candidate-title">
                  <strong>{l.candidates[candidate]}</strong>
                  {appointed && (
                    <span>
                      <Check size={14} />
                      {l.appointed}
                    </span>
                  )}
                </div>
                <p>{l.profiles[candidate]}</p>
                <dl className="civic-attributes">
                  {attributes.map((key) => (
                    <div key={key}>
                      <dt>{l[key]}</dt>
                      <dd>{ministers[candidate][key]}</dd>
                    </div>
                  ))}
                </dl>
                {!appointed && (
                  <Action
                    ctx={ctx}
                    action={{ kind: 'appoint', portfolio, candidate }}
                    label={l.appoint}
                  />
                )}
              </div>
            )
          })}
        </div>
        <p className="form-hint">{l.staffHint}</p>
      </Panel>
      <div className="econ-stack">
        <Panel title={l.institutions} icon={<Landmark />}>
          <dl className="civic-indicators">
            {indicators.map((key) => (
              <div key={key}>
                <dt>{l[key]}</dt>
                <dd>{p[key]} / 100</dd>
                <dd aria-hidden="true">
                  <Bar value={p[key]} color={key === 'corruption' ? '#e19a84' : '#9dceb3'} />
                </dd>
              </div>
            ))}
          </dl>
          <p className="form-hint">{l.institutionHint}</p>
          <h3>{l.currentTeam}</h3>
          <dl className="civic-attributes">
            {attributes.map((key) => (
              <div key={key}>
                <dt>{l[key]}</dt>
                <dd>{cabinetAverage(p, key)}</dd>
              </div>
            ))}
          </dl>
          <p className="form-hint">{l.cabinetHint}</p>
        </Panel>
        <Panel title={l.rules} icon={<ScrollText />}>
          <Ledger
            rows={[
              [l.system, l.systems[p.system]],
              [l.ruler, l.party[p.ruler]],
              [l.term, rule.term + ' ' + l.months],
              [l.threshold, rule.bill + ' / 100'],
              [l.removal, rule.removal + ' / 100'],
              [l.partners, rule.partners],
            ]}
          />
          <p className="form-hint">{l.systemNotes[p.system]}</p>
        </Panel>
      </div>
    </div>
  )
}
