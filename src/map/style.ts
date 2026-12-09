import type { FeatureCollection, LineString } from 'geojson'
import type { ExpressionSpecification, StyleSpecification } from 'maplibre-gl'
import type { CountryId } from '../data/countries'

const grid: FeatureCollection<LineString> = { type: 'FeatureCollection', features: [] }
function addLine(coordinates: number[][]) {
  grid.features.push({
    type: 'Feature',
    properties: {},
    geometry: { type: 'LineString', coordinates },
  })
}
for (let lng = -180; lng < 180; lng += 20)
  addLine([
    [lng, -85],
    [lng, 85],
  ])
for (let lat = -80; lat <= 80; lat += 20)
  addLine(Array.from({ length: 37 }, (_, i) => [-180 + i * 10, lat]))

export const countryPaint: ExpressionSpecification = [
  'case',
  ['boolean', ['feature-state', 'selected'], false],
  '#c3a061',
  [
    'match',
    ['get', 'tone'],
    1,
    '#626c63',
    2,
    '#78816f',
    3,
    '#687568',
    4,
    '#768071',
    5,
    '#657169',
    6,
    '#747d6d',
    '#6b7366',
  ],
]
export function atlasStyle(id: CountryId): StyleSpecification {
  const local = (file: string) =>
    new URL(import.meta.env.BASE_URL + 'atlas/' + file, document.baseURI).href
  return {
    version: 8,
    sources: {
      world: { type: 'geojson', data: local('countries.geojson'), promoteId: 'iso', maxzoom: 5 },
      relief: {
        type: 'raster',
        tiles: [local('relief.webp')],
        tileSize: 512,
        minzoom: 0,
        maxzoom: 0,
      },
      grid: { type: 'geojson', data: grid },
    },
    layers: [
      { id: 'sea', type: 'background', paint: { 'background-color': '#1b2628' } },
      { id: 'land', type: 'fill', source: 'world', paint: { 'fill-color': countryPaint } },
      {
        id: 'topography',
        type: 'raster',
        source: 'relief',
        paint: { 'raster-opacity': 0.9, 'raster-fade-duration': 0 },
      },
      {
        id: 'borders',
        type: 'line',
        source: 'world',
        paint: { 'line-color': '#313d37', 'line-width': 0.7, 'line-opacity': 0.94 },
      },
      {
        id: 'grid',
        type: 'line',
        source: 'grid',
        paint: { 'line-color': '#a1ada3', 'line-opacity': 0.17, 'line-width': 0.7 },
      },
      {
        id: 'selection',
        type: 'line',
        source: 'world',
        filter: ['==', ['get', 'iso'], id],
        paint: { 'line-color': '#dfb66a', 'line-width': 1.15 },
      },
    ],
  }
}
