import type { CountryId } from './countries'

// Fictional scenario presets. Constitutional form, government model and player party
// are different things. No slot stands for an actual party, office holder or survey.
export const systems = [
  'democratic',
  'hybrid',
  'authoritarian',
  'military',
  'technocratic',
] as const
export type System = (typeof systems)[number]
export const institutions = {
  // term in months, bill/no-confidence thresholds out of 100 seats
  democratic: {
    term: 48,
    bill: 51,
    removal: 51,
    partners: 3,
    bias: 0,
    freedoms: 78,
    administration: 1,
    reserve: 0.6,
    bargain: 8,
  },
  hybrid: {
    term: 60,
    bill: 48,
    removal: 56,
    partners: 2,
    bias: 4,
    freedoms: 53,
    administration: 2,
    reserve: 0.9,
    bargain: 10,
  },
  authoritarian: {
    term: 72,
    bill: 42,
    removal: 66,
    partners: 1,
    bias: 8,
    freedoms: 31,
    administration: 4,
    reserve: 1.1,
    bargain: 15,
  },
  military: {
    term: 36,
    bill: 45,
    removal: 60,
    partners: 1,
    bias: 5,
    freedoms: 35,
    administration: -4,
    reserve: 1.6,
    bargain: 14,
  },
  technocratic: {
    term: 48,
    bill: 55,
    removal: 55,
    partners: 2,
    bias: 0,
    freedoms: 64,
    administration: 9,
    reserve: 0.55,
    bargain: 12,
  },
} as const satisfies Record<System, object>

export const parties = ['union', 'labour', 'market', 'rights', 'national'] as const
export type Party = (typeof parties)[number]
export const playerParty: Party = 'union'
export const groups = [
  'workers',
  'services',
  'rural',
  'specialists',
  'retired',
  'business',
  'industry',
  'finance',
] as const
export type Group = (typeof groups)[number]
export const laws = ['insurance', 'enterprise', 'audit', 'liberty', 'reserve', 'exchange'] as const
export type Law = (typeof laws)[number]
export const portfolios = ['economy', 'society', 'justice', 'foreign'] as const
export type Portfolio = (typeof portfolios)[number]
export const candidates = ['manager', 'expert', 'mediator'] as const
export type Candidate = (typeof candidates)[number]
export const ministers = {
  manager: { skill: 72, integrity: 54, negotiation: 4 },
  expert: { skill: 90, integrity: 83, negotiation: 0 },
  mediator: { skill: 58, integrity: 65, negotiation: 12 },
} as const
// A partner asks for the first outstanding measure in its programme.
export const platforms: Record<Party, { priority: Law[]; opposed: Law; base: Group[] }> = {
  union: {
    priority: ['audit', 'enterprise', 'insurance'],
    opposed: 'reserve',
    base: ['services', 'rural'],
  },
  labour: {
    priority: ['insurance', 'audit', 'liberty'],
    opposed: 'enterprise',
    base: ['workers', 'retired', 'services'],
  },
  market: {
    priority: ['enterprise', 'exchange', 'audit'],
    opposed: 'insurance',
    base: ['finance', 'industry', 'business'],
  },
  rights: {
    priority: ['liberty', 'exchange', 'audit'],
    opposed: 'reserve',
    base: ['specialists', 'services'],
  },
  national: {
    priority: ['reserve', 'insurance', 'enterprise'],
    opposed: 'exchange',
    base: ['rural', 'industry', 'retired'],
  },
}
export const programmes = ['jobs', 'fairness', 'accountability'] as const
export type Programme = (typeof programmes)[number]
export const campaignGroups = {
  jobs: ['workers', 'business'],
  fairness: ['retired', 'rural'],
  accountability: ['services', 'specialists'],
} as const satisfies Record<Programme, readonly Group[]>
export const budgets = ['services', 'capital', 'transport'] as const
export type BudgetChoice = (typeof budgets)[number]
export const budgetsByChoice = {
  services: { industryShare: 10, infrastructureShare: 8 },
  capital: { industryShare: 23, infrastructureShare: 10 },
  transport: { industryShare: 14, infrastructureShare: 18 },
} as const
// Historical institutions are described separately. The player can choose any
// alternate institutional model before launch. The other countries use this table.
export const starts: Record<CountryId, { system: System; partner: Exclude<Party, 'union'> }> = {
  RUS: { system: 'hybrid', partner: 'national' },
  CHN: { system: 'authoritarian', partner: 'market' },
  USA: { system: 'democratic', partner: 'market' },
  DEU: { system: 'democratic', partner: 'labour' },
  IND: { system: 'democratic', partner: 'national' },
  BRA: { system: 'democratic', partner: 'labour' },
  FRA: { system: 'democratic', partner: 'rights' },
  GBR: { system: 'democratic', partner: 'labour' },
  JPN: { system: 'democratic', partner: 'market' },
  KOR: { system: 'democratic', partner: 'rights' },
  TUR: { system: 'hybrid', partner: 'national' },
  IDN: { system: 'democratic', partner: 'market' },
  AUS: { system: 'democratic', partner: 'labour' },
  CAN: { system: 'democratic', partner: 'rights' },
  MEX: { system: 'democratic', partner: 'labour' },
  ZAF: { system: 'democratic', partner: 'market' },
  TWN: { system: 'democratic', partner: 'market' },
  IRN: { system: 'authoritarian', partner: 'national' },
  ISR: { system: 'democratic', partner: 'national' },
  SAU: { system: 'authoritarian', partner: 'market' },
  POL: { system: 'democratic', partner: 'rights' },
  UKR: { system: 'hybrid', partner: 'labour' },
}
