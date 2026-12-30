// Rebuild the static subset from the supplied HEGEMONY_2027 data. No HTML or remote code runs.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { strict as assert } from 'node:assert'
const folder = process.argv[2]
assert(folder, 'node scripts/import-atlas.mjs <directory containing six JSON files>')
const read = (file) => {
  const data = JSON.parse(readFileSync(join(folder, file + '.json'), 'utf8'))
  assert.equal(data.schemaVersion, '1.0.0')
  assert.equal(data.scenario, 2027)
  assert.equal(data.asOf, '2026-12-26')
  return data.records
}
const sources = read('sources')
const countries = read('countries')
const industries = read('industries')
const technology = read('technologies')
const resources = read('resources')
const trade = read('trade')
const ids = Object.keys(countries).sort()
assert.equal(ids.length, 20)
for (const data of [industries, technology, resources, trade])
  assert.deepEqual(Object.keys(data).sort(), ids)
const used = new Set()
function observed(record, period, unit) {
  assert(record && record.value != null && Number.isFinite(record.value))
  if (period) assert.equal(record.period, period)
  if (unit) assert.equal(record.unit, unit)
  assert.ok(Object.hasOwn(sources, record.source), record.source)
  assert.ok(['published', 'estimate', 'forecast'].includes(record.status))
  used.add(record.source)
  return record.value
}
const series = (r) => ({ value: observed(r), period: r.period, source: r.source, status: r.status })
const grade = (n) => {
  assert(Number.isInteger(n) && n >= 0 && n <= 100)
  return n
}
const marketIds = { USA: 'USA', China: 'CHN', Germany: 'DEU', Mexico: 'MEX', Poland: 'POL' }
const rows = {}
for (const id of ids) {
  const c = countries[id],
    r = resources[id],
    t = trade[id],
    tech = technology[id],
    i = industries[id]
  const base = c.estimate2026
  const economy = (key, unit) => observed(base[key], 2026, unit)
  const technologyScores = Object.values(tech.design).map(grade)
  assert.equal(technologyScores.length, 6)
  const energy = r.netImportsPctUse ?? r.grossImportsPctSupply
  const supplier = marketIds[t.exportAnchor.partner]
  assert(supplier && supplier !== id)
  const scores = c.scores
  const row = {
    population: Math.round(economy('LP', 'Millions of people') * 1e6),
    gdp: Math.round(economy('NGDPD', 'Billions of U.S. dollars') * 1000),
    debtRatio: economy('GGXWDG_NGDP', 'Percent of GDP'),
    balance: economy('GGXCNL_NGDP', 'Percent of GDP'),
    inflation: economy('PCPIPCH', 'Annual percent change'),
    growth: economy('NGDP_RPCH', 'Annual percent change'),
    outlook: observed(c.forecast2027.NGDP_RPCH, 2027, 'Annual percent change'),
    medianAge: observed(c.demography2023.MedianAgePop, 2023),
    energyImports: series(energy),
    grossEnergy: !r.netImportsPctUse,
    exportShare: series(t.exportAnchor),
    market: supplier,
    manufacturing: series(i.sectors.manufacturing),
    research: series(tech.rd),
    memberships: c.memberships.map((m) => m.value),
    scores: {
      scale: grade(scores.market),
      manufacturing: grade(scores.manufacturing),
      research: grade(scores.researchIntensity),
      energy: grade(scores.energyCover),
      spread: grade(scores.exportSpread),
      military: grade(scores.militaryPotential),
      precision: grade(i.design.precision),
      application: Math.round(technologyScores.reduce((a, b) => a + b) / technologyScores.length),
    },
  }
  assert(row.gdp > 0 && row.population > 0 && row.debtRatio >= 0)
  assert.equal(row.scores.spread, Math.round(100 - row.exportShare.value))
  assert.equal(
    row.scores.energy,
    Math.round(Math.max(0, Math.min(100, 100 - row.energyImports.value)))
  )
  rows[id] = row
}
const references = Object.fromEntries(
  [...used].sort().map((key) => [key, { title: sources[key].title, edition: sources[key].edition }])
)
const output = { version: '1.0.0', asOf: '2026-12-26', references, rows }
writeFileSync(
  new URL('../src/data/atlas-2027.json', import.meta.url),
  JSON.stringify(output, null, 2) + '\n'
)
console.log('Validated', ids.length, 'country profiles and', used.size, 'source references')
