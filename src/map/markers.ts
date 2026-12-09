import { Marker, type Map as Atlas } from 'maplibre-gl'
import { countries, countryIds, type CountryId } from '../data/countries'
import { t } from '../i18n'

const labels: { text: string; pos: [number, number]; id?: CountryId; sea?: boolean }[] = [
  { text: t.countries.RUS.name, pos: [98, 62], id: 'RUS' },
  { text: t.countries.USA.name, pos: [-106, 38], id: 'USA' },
  { text: t.countries.CHN.name, pos: [102, 34], id: 'CHN' },
  { text: t.countries.BRA.name, pos: [-55, -8], id: 'BRA' },
  { text: t.countries.IND.name, pos: [80, 19], id: 'IND' },
  { text: t.countries.CAN.name, pos: [-101, 58], id: 'CAN' },
  { text: t.countries.AUS.name, pos: [133, -25], id: 'AUS' },
  { text: t.continents.africa, pos: [19, 3] },
  { text: t.labels.GRL, pos: [-42, 71] },
  { text: t.oceans[0]!, pos: [-142, 1], sea: true },
  { text: t.oceans[1]!, pos: [-37, 20], sea: true },
  { text: t.oceans[2]!, pos: [70, -26], sea: true },
]

export function addAtlasMarkers(map: Atlas, onSelect: (id: CountryId) => void) {
  const tracked: { el: HTMLElement; id: CountryId }[] = []
  for (const label of labels) {
    const el = document.createElement('span')
    el.className = label.sea ? 'sea-label' : 'land-label'
    el.textContent = label.text
    el.setAttribute('aria-hidden', 'true')
    if (label.id) tracked.push({ el, id: label.id })
    new Marker({ element: el }).setLngLat(label.pos).addTo(map)
  }
  for (const id of countryIds) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'capital-marker'
    button.setAttribute('aria-label', t.mapSelection + ' · ' + t.countries[id].name)
    const dot = document.createElement('i')
    const name = document.createElement('span')
    name.textContent = t.countries[id].capital
    button.append(dot, name)
    button.addEventListener('click', (event) => {
      event.stopPropagation()
      onSelect(id)
    })
    tracked.push({ el: button, id })
    new Marker({ element: button }).setLngLat(countries[id].capitalPosition).addTo(map)
  }
  return (selected: CountryId) => {
    for (const { el, id } of tracked) {
      el.classList.toggle('chosen', id === selected)
      if (el.tagName === 'BUTTON') el.setAttribute('aria-pressed', String(id === selected))
    }
  }
}
