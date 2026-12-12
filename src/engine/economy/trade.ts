import { goodIds, type Good } from '../../data/resources'
import type { CountryId } from '../../data/countries'
import type { World } from '../model'
import type { Period } from './production'
import type { Route } from './model'
import { restricted } from '../science/rules'
import { storageLimit } from './scenario'

export const tradable = goodIds.filter((g) => !['freight', 'software', 'defence'].includes(g))
export function routeKey(a: CountryId, b: CountryId, good: Good) {
  return [a, b].sort().join('-') + '-' + good
}

export type Periods = Record<CountryId, Period>
type Pair = Pick<Route, 'seller' | 'buyer' | 'good'>
// Читаем остаток именно в точке исполнения. Уже полученный импорт доступен для реэкспорта.
export function quote(world: World, periods: Periods, route: Pair) {
  const seller = world.countries[route.seller].economy,
    buyer = world.countries[route.buyer].economy
  const from = seller.market[route.good],
    to = buyer.market[route.good]
  const supply = periods[route.seller],
    receipt = periods[route.buyer]
  const price = Math.max(1, Math.round((from.price + to.price) / 2))
  if (restricted(world, route.seller, route.buyer, route.good))
    return {
      price,
      capacity: 0,
      constraint: 'restricted' as const,
      reserve: supply.household[route.good],
    }
  const limits: [Route['constraint'], number][] = [
    ['stock', Math.max(0, from.stock - supply.household[route.good])],
    ['storage', Math.max(0, storageLimit(route.buyer, route.good) - to.stock)],
    [
      'logistics',
      Math.min(
        supply.freightLeft,
        receipt.freightLeft,
        seller.market.freight.stock * 8,
        buyer.market.freight.stock * 8
      ),
    ],
    ['funds', Math.floor(buyer.fx / price)],
  ]

  const [constraint, capacity] = limits.reduce((a, b) => (a[1] <= b[1] ? a : b))
  return { price, capacity, constraint, reserve: supply.household[route.good] }
}
export function ship(world: World, periods: Periods, route: Route) {
  const seller = world.countries[route.seller].economy,
    buyer = world.countries[route.buyer].economy
  const from = seller.market[route.good],
    to = buyer.market[route.good]
  const supply = periods[route.seller],
    receipt = periods[route.buyer]

  const { capacity, price, constraint } = quote(world, periods, route)
  const shipped = Math.min(route.quantity, capacity)
  route.constraint = shipped < route.quantity ? constraint : 'none'
  if (constraint !== 'restricted') from.demand += route.quantity
  route.shipped = shipped
  route.price = price
  from.stock -= shipped
  from.exports += shipped
  to.stock += shipped
  to.imports += shipped
  seller.exportSales += shipped * price
  buyer.importBill += shipped * price
  seller.fx += shipped * price
  buyer.fx -= shipped * price
  supply.freightLeft -= shipped
  receipt.freightLeft -= shipped
  for (const market of [seller.market, buyer.market]) {
    const freight = Math.ceil(shipped / 8)
    market.freight.stock -= freight
    market.freight.shipping += freight
    market.freight.demand += freight
  }
}
export function clearTrade(world: World, periods: Periods) {
  for (const route of world.routes) ship(world, periods, route)
}
