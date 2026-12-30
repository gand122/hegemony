import { dataKind, type CountryId } from './countries'
import type { Sector } from './industries'

// Условные игровые программы, в топологическом порядке. Стоимость в млн игровых долларов.
export const technologyIds = [
  'networks',
  'computing',
  'materials',
  'smart-grid',
  'bio',
  'cyber',
  'ai',
  'chips',
  'efficient-furnace',
  'renewables',
  'agritech',
  'quantum',
  'robotics',
  'automation',
  'nuclear',
  'storage',
  'space',
  'drones',
  'transport',
  'flex-grid',
] as const
export type Tech = (typeof technologyIds)[number]
export type Effect = 'labour' | 'capacity' | 'research' | 'logistics' | 'strategic'
function node(
  prerequisites: Tech[],
  industry: Sector,
  researchCost: number,
  teams: number,
  labs: number,
  infrastructure: number,
  gdp: number,
  sites: number,
  effect: Effect,
  bonus: number
) {
  return {
    prerequisites,
    industry,
    researchCost,
    teams,
    labs,
    infrastructure,
    gdp,
    sites,
    effect,
    bonus,
  }
}
export const catalog = {
  networks: node([], 'it', 1400, 4, 2, 35, 55, 3, 'logistics', 10),
  computing: node([], 'it', 1600, 5, 2, 35, 55, 3, 'research', 12),
  materials: node([], 'metallurgy', 1800, 5, 2, 35, 55, 3, 'labour', 10),
  'smart-grid': node([], 'energy', 1200, 4, 2, 35, 55, 3, 'capacity', 3),
  bio: node([], 'chemicals', 1700, 5, 2, 35, 55, 3, 'labour', 10),
  cyber: node(['networks'], 'it', 2200, 6, 3, 40, 60, 3, 'capacity', 3),
  ai: node(['networks', 'computing'], 'it', 2800, 7, 3, 40, 65, 4, 'research', 16),
  chips: node(['computing', 'materials'], 'microelectronics', 3000, 7, 3, 40, 60, 5, 'capacity', 4),
  'efficient-furnace': node(
    ['materials', 'smart-grid'],
    'metallurgy',
    2400,
    6,
    3,
    40,
    60,
    4,
    'capacity',
    3
  ),
  renewables: node(['smart-grid'], 'energy', 2200, 6, 3, 40, 60, 4, 'labour', 12),
  agritech: node(['bio'], 'agriculture', 2300, 6, 3, 40, 60, 4, 'capacity', 3),
  quantum: node(['cyber', 'chips'], 'it', 4800, 10, 5, 45, 70, 5, 'research', 20),
  robotics: node(['ai', 'chips'], 'robotics', 3800, 8, 4, 45, 65, 5, 'capacity', 4),
  automation: node(['ai', 'efficient-furnace'], 'machinery', 3600, 8, 4, 45, 65, 5, 'labour', 15),
  nuclear: node(['efficient-furnace'], 'energy', 4400, 9, 5, 45, 70, 5, 'capacity', 4),
  storage: node(
    ['renewables', 'efficient-furnace'],
    'chemicals',
    3300,
    8,
    4,
    45,
    65,
    5,
    'capacity',
    4
  ),
  space: node(['quantum', 'robotics'], 'microelectronics', 5600, 12, 6, 50, 70, 6, 'research', 24),
  drones: node(['robotics'], 'robotics', 4200, 10, 5, 45, 65, 5, 'strategic', 6),
  transport: node(['automation', 'storage'], 'transport', 4200, 10, 5, 45, 65, 5, 'logistics', 20),
  'flex-grid': node(['nuclear', 'storage'], 'energy', 5000, 11, 5, 50, 70, 6, 'labour', 16),
} satisfies Record<Tech, ReturnType<typeof node>>
export const technologies = {
  dataKind,
  entries: technologyIds.map((id) => ({ id, ...catalog[id] })),
}
// Один стартовый прототип на страну. Это баланс сценария, не оценка реальных государств.
export const startingPrototype: Record<CountryId, Tech> = {
  RUS: 'materials',
  CHN: 'computing',
  USA: 'computing',
  DEU: 'smart-grid',
  IND: 'networks',
  BRA: 'bio',
  FRA: 'smart-grid',
  GBR: 'networks',
  JPN: 'materials',
  KOR: 'computing',
  TUR: 'networks',
  IDN: 'bio',
  AUS: 'materials',
  CAN: 'smart-grid',
  MEX: 'bio',
  ZAF: 'materials',
  TWN: 'computing',
  IRN: 'materials',
  ISR: 'networks',
  SAU: 'smart-grid',
  POL: 'materials',
  UKR: 'bio',
}
export const initialControls: Partial<Record<CountryId, CountryId[]>> = {
  USA: ['RUS'],
  CHN: ['USA'],
}
