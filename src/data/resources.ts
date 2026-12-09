import { dataKind } from './countries'

// Условные игровые значения. Цена — млн $ за партию. Спрос и буфер — партии на базовый цикл.
export const goods = {
  oil: [12, 1, 4],
  gas: [9, 1, 3],
  coal: [6, 1, 3],
  uranium: [22, 0, 2],
  iron: [8, 0, 5],
  copper: [15, 1, 5],
  lithium: [17, 0, 2],
  rareEarths: [23, 0, 2],
  food: [12, 8, 8],
  electricity: [7, 8, 16],
  steel: [19, 2, 6],
  chips: [44, 1, 4],
  electronics: [54, 2, 5],
  equipment: [60, 2, 5],
  chemicals: [22, 2, 4],
  robots: [94, 2, 3],
  defence: [92, 3, 3],
  software: [45, 5, 3],
  freight: [15, 4, 6],
} as const
// Вес потребительской корзины для индекса цен. Государственные заказы и оборудование в неё не входят.
export const consumerBasket: Partial<Record<keyof typeof goods, number>> = {
  food: 8,
  electricity: 5,
  gas: 2,
  oil: 1,
  electronics: 2,
  software: 1,
  freight: 2,
}
export type Good = keyof typeof goods
export const goodIds = Object.keys(goods) as Good[]
export const resourceCatalog = { dataKind, goods }
export function byKey<K extends string, V>(keys: readonly K[], make: (key: K) => V): Record<K, V> {
  return Object.fromEntries(keys.map((key) => [key, make(key)])) as Record<K, V>
}
