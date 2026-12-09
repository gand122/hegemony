import { useState } from 'react'
import { Handshake, Ship } from 'lucide-react'
import { countryIds, type CountryId } from '../../data/countries'
import type { Good } from '../../data/resources'
import { money, number, t } from '../../i18n'
import { tradeBlock } from '../../engine/economy/decisions'
import { tradable } from '../../engine/economy/trade'
import { Ledger, Panel, percent, type EconomicProps } from './shared'

export function TradePanel({ world, disabled, decide }: EconomicProps) {
  const partners = countryIds.filter((id) => id !== world.player)
  const [partner, setPartner] = useState<CountryId>(partners[0]!)
  const [good, setGood] = useState<Good>('oil'),
    [direction, setDirection] = useState<'import' | 'export'>('import'),
    [quantity, setQuantity] = useState(5)
  const e = world.countries[world.player].economy,
    other = world.countries[partner].economy,
    l = t.eco
  const routes = world.routes.filter((r) => r.buyer === world.player || r.seller === world.player)
  const blocked = tradeBlock(world, partner, good)
  return (
    <div className="econ-columns">
      <Panel title={l.bilateral} icon={<Handshake />}>
        <form
          onSubmit={(ev) => {
            ev.preventDefault()
            if (!blocked) void decide({ type: 'signTrade', partner, good, direction, quantity })
          }}
        >
          <div className="econ-fields">
            <label>
              {l.partner}
              <select value={partner} onChange={(ev) => setPartner(ev.target.value as CountryId)}>
                {partners.map((id) => (
                  <option key={id} value={id}>
                    {t.countries[id].name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {l.direction}
              <select
                value={direction}
                onChange={(ev) => setDirection(ev.target.value as typeof direction)}
              >
                <option value="import">{l.import}</option>
                <option value="export">{l.export}</option>
              </select>
            </label>
            <label>
              {l.resource}
              <select value={good} onChange={(ev) => setGood(ev.target.value as Good)}>
                {tradable.map((g) => (
                  <option key={g} value={g}>
                    {l.goods[g]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {l.quantity}
              <input
                required
                type="number"
                min={1}
                max={200}
                step={1}
                value={Number.isNaN(quantity) ? '' : quantity}
                onChange={(ev) => setQuantity(ev.target.valueAsNumber)}
              />
            </label>
          </div>
          <Ledger
            rows={[
              [l.quote, money(Math.round((e.market[good].price + other.market[good].price) / 2))],
              [l.partnerStock, number(other.market[good].stock) + ' ' + l.lots],
              [l.partnerFunds, money(other.fx)],
            ]}
          />
          <p className="form-hint">{l.tradeHint}</p>
          {blocked && <p className="replace-note">{l.blocks[blocked]}</p>}
          <button
            className="primary"
            disabled={
              disabled || !!blocked || !Number.isInteger(quantity) || quantity < 1 || quantity > 200
            }
          >
            {l.sign}
          </button>
        </form>
      </Panel>
      <Panel title={l.routes} icon={<Ship />}>
        <Ledger
          rows={[
            [l.currency, money(e.fx)],
            [l.importBill, money(e.importBill)],
            [l.exportSales, money(e.exportSales)],
            [l.metrics.importShare, percent(e.importShare)],
          ]}
        />
        <p className="form-hint">{l.importNote}</p>
        {routes.length ? (
          <ul className="econ-orders">
            {routes.map((r) => {
              const importing = r.buyer === world.player,
                partnerId = importing ? r.seller : r.buyer
              return (
                <li key={r.seller + r.buyer + r.good}>
                  <div>
                    <strong>
                      {l.goods[r.good]} · {t.countries[partnerId].name}
                    </strong>
                    <span>
                      {importing ? l.import : l.export} · {l.delivered} {r.shipped} / {r.quantity} ·{' '}
                      {money(r.shipped * r.price)}
                    </span>
                    <small>{l.routeStatus[r.constraint]}</small>
                  </div>
                  <button
                    className="text-btn"
                    disabled={disabled}
                    onClick={() =>
                      void decide({ type: 'endTrade', partner: partnerId, good: r.good })
                    }
                  >
                    {l.cancelTrade}
                  </button>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="form-hint">{l.noRoutes}</p>
        )}
      </Panel>
    </div>
  )
}
