import { ArrowRight, Handshake, Landmark } from 'lucide-react'
import { parties, playerParty, institutions, platforms, type Party } from '../../data/politics'
import { bloc, members, seats } from '../../engine/politics/scenario'
import { demand } from '../../engine/politics/parliament'
import { Panel, Ledger } from '../economy/shared'
import { l, partyColor, partyRole, Action, type Props } from './shared'

// One point per seat. Sort concentric rows by angle so each faction forms a sector.
const chamber = [12, 16, 20, 24, 28]
  .flatMap((count, row) =>
    Array.from({ length: count }, (_, index) => {
      const angle = (Math.PI * (index + 0.5)) / count
      const radius = 70 + row * 23
      return { angle, x: 175 - radius * Math.cos(angle), y: 174 - radius * Math.sin(angle) }
    })
  )
  .sort((a, b) => a.angle - b.angle)

export function Chamber({
  p,
  selected,
  select,
}: {
  p: Props['p']
  selected?: Party
  select: (party: Party) => void
}) {
  const government = bloc(p)
  const order = [...government, ...parties.filter((k) => !government.includes(k))]
  const allocation = order.flatMap((k) => Array<Party>(p.seats[k]).fill(k))
  const total = seats(p, government)
  return (
    <div className="pol-chamber">
      <svg
        viewBox="0 0 350 184"
        role="img"
        aria-label={l.coalitionCount + ' · ' + total + ' / 100'}
      >
        {chamber.map(({ x, y }, i) => {
          const key = allocation[i]!
          return (
            <circle
              key={i}
              cx={x}
              cy={y}
              r={7.1}
              fill={partyColor(key)}
              opacity={selected && selected !== key ? 0.48 : 1}
            >
              <title>{l.party[key]}</title>
            </circle>
          )
        })}
        <text x="175" y="152" textAnchor="middle" fill="var(--text)" fontSize="36" fontWeight="600">
          {total}
        </text>
        <text x="175" y="173" textAnchor="middle" fill="var(--muted)" fontSize="12">
          {l.elected}
        </text>
      </svg>
      <div className="pol-factions">
        {order.map((key) => (
          <button key={key} aria-pressed={selected === key} onClick={() => select(key)}>
            <i style={{ background: partyColor(key) }} />
            <span>
              {l.party[key]}
              <small>{partyRole(p, key)}</small>
            </span>
            <b>{p.seats[key]}</b>
          </button>
        ))}
      </div>
    </div>
  )
}

export function Parliament({
  ctx,
  active,
  select,
}: {
  ctx: Props
  active: Party
  select: (k: Party) => void
}) {
  const { p, open } = ctx
  const party = active,
    faction = platforms[party],
    ours = members(p).includes(party)
  const government = p.ruler === playerParty
  const request = demand(p, party)
  const canTalk = party !== p.ruler && party !== playerParty
  return (
    <div className="econ-columns">
      <Panel title={l.parties} icon={<Landmark />}>
        <Chamber p={p} selected={active} select={select} />
        <Ledger
          rows={[
            [l.coalitionCount, seats(p, bloc(p))],
            [l.oppositionSeats, 100 - seats(p, bloc(p))],
            [government ? l.yourParty : l.alt, seats(p, [playerParty, ...p.allies])],
            [l.partners, members(p).length + ' / ' + institutions[p.system].partners],
            [l.threshold, institutions[p.system].bill],
            [l.removal, institutions[p.system].removal],
          ]}
        />
        <p className="form-hint">{l.negotiationAdvice}</p>
        <button className="secondary" onClick={() => open('reforms', { type: 'confidence' })}>
          {l.confidence}
          <ArrowRight size={14} />
        </button>
      </Panel>
      <Panel title={l.negotiations} icon={<Handshake />}>
        <div className="pol-lead" style={{ color: partyColor(party) }}>
          {l.party[party]}
        </div>
        <p>
          {l.ideology[party]} · {partyRole(p, party)}
        </p>
        <Ledger
          rows={[
            [l.share, p.seats[party]],
            [l.voters, faction.base.map((g) => l.groups[g]).join(', ')],
            [l.programme, faction.priority.map((k) => l.laws[k]).join(', ')],
            [l.against, l.laws[faction.opposed]],
            [l.relations, p.relations[party] + ' / 100'],
          ]}
        />
        {canTalk ? (
          <div>
            <h3>
              {l.wants} · {request ? l.laws[request] : l.none}
            </h3>
            <p>
              {request ? l.dealHint : l.blocks.fulfilled} {p.promise || request ? l.brokenHint : ''}
            </p>
            <Action ctx={ctx} action={{ kind: 'negotiate', party }} label={l.agreed} />
            {ours && <p className="form-hint">{l.leaveHint}</p>}
            <Action
              ctx={ctx}
              action={{ kind: ours ? 'dismiss' : 'invite', party }}
              label={ours ? l.dismiss : government ? l.invite : l.inviteOpposition}
              secondary
            />
          </div>
        ) : (
          <p className="form-hint">{l.negotiationAdvice}</p>
        )}
      </Panel>
    </div>
  )
}
