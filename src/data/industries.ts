import { dataKind } from './countries'
import type { Good } from './resources'

export interface Recipe {
  inputs: Partial<Record<Good, number>>
  outputs: Partial<Record<Good, number>>
}
interface Industry {
  months: number
  publicShare: number
  labour: number
  lines: Recipe[]
}

// Порядок перечисления фиксирует очерёдность использования ресурсов. Условные игровые рецепты.
const catalog = {
  energy: {
    months: 6,
    publicShare: 65,
    labour: 1,
    lines: [
      { inputs: {}, outputs: { electricity: 10 } },
      { inputs: { gas: 1, coal: 1 }, outputs: { electricity: 18 } },
      { inputs: { uranium: 1 }, outputs: { electricity: 9 } },
    ],
  },
  mining: {
    months: 5,
    publicShare: 55,
    labour: 3,
    lines: [
      {
        inputs: { electricity: 2 },
        outputs: {
          oil: 4,
          gas: 3,
          coal: 4,
          uranium: 2,
          iron: 6,
          copper: 5,
          lithium: 2,
          rareEarths: 2,
        },
      },
    ],
  },
  chemicals: {
    months: 4,
    publicShare: 30,
    labour: 2,
    lines: [{ inputs: { oil: 2, electricity: 2 }, outputs: { chemicals: 5 } }],
  },
  agriculture: {
    months: 3,
    publicShare: 20,
    labour: 3,
    lines: [{ inputs: { chemicals: 1, electricity: 2 }, outputs: { food: 10 } }],
  },
  metallurgy: {
    months: 5,
    publicShare: 45,
    labour: 2,
    lines: [{ inputs: { coal: 1, iron: 3, electricity: 3 }, outputs: { steel: 8 } }],
  },
  microelectronics: {
    months: 8,
    publicShare: 25,
    labour: 2,
    lines: [
      { inputs: { copper: 1, rareEarths: 1, chemicals: 1, electricity: 3 }, outputs: { chips: 5 } },
      { inputs: { chips: 2, copper: 2, lithium: 1, electricity: 2 }, outputs: { electronics: 6 } },
    ],
  },
  machinery: {
    months: 5,
    publicShare: 35,
    labour: 2,
    lines: [{ inputs: { steel: 2, electronics: 1, electricity: 2 }, outputs: { equipment: 7 } }],
  },
  robotics: {
    months: 6,
    publicShare: 20,
    labour: 2,
    lines: [
      {
        inputs: { chips: 1, equipment: 1, electronics: 1, electricity: 3 },
        outputs: { robots: 3 },
      },
    ],
  },
  defence: {
    months: 6,
    publicShare: 75,
    labour: 2,
    lines: [
      {
        inputs: { equipment: 1, steel: 1, electronics: 1, electricity: 2 },
        outputs: { defence: 3 },
      },
    ],
  },
  it: {
    months: 3,
    publicShare: 20,
    labour: 2,
    lines: [{ inputs: { electronics: 1, electricity: 2 }, outputs: { software: 5 } }],
  },
  transport: {
    months: 4,
    publicShare: 50,
    labour: 3,
    lines: [{ inputs: { oil: 1, equipment: 1, electricity: 1 }, outputs: { freight: 8 } }],
  },
} satisfies Record<string, Industry>
export type Sector = keyof typeof catalog
export const sectors = Object.keys(catalog) as Sector[]
export const industry: Record<Sector, Industry> = catalog
export const industries = { dataKind, entries: sectors.map((id) => ({ id, ...industry[id] })) }
export const pairs = (items: Partial<Record<Good, number>>) =>
  Object.entries(items) as [Good, number][]
