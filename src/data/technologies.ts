import { dataKind } from './countries'

// Условные игровые данные. Стоимость в очках исследования для будущего модуля.
export const technologies = {
  dataKind,
  entries: [
    { id: 'smart-grid', researchCost: 120, prerequisites: [], industry: 'energy' },
    {
      id: 'efficient-furnace',
      researchCost: 180,
      prerequisites: ['smart-grid'],
      industry: 'metallurgy',
    },
  ],
} as const
