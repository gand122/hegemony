import { dataKind } from './countries'

// Условный каталог проектируемых отраслей. Доли и выпуск пока не моделируются.
export const industries = {
  dataKind,
  entries: [
    { id: 'energy', inputs: [], output: 'electricity' },
    { id: 'metallurgy', inputs: ['electricity', 'ore'], output: 'steel' },
    { id: 'machinery', inputs: ['electricity', 'steel'], output: 'equipment' },
  ],
} as const
