import { useState } from 'react'
import { BookOpen, CircleHelp } from 'lucide-react'
import { articles, wikiRu as l, type Topic } from '../../i18n/wiki-ru'
import { t } from '../../i18n'
import { Dialog } from '../Dialog'

const ids = Object.keys(articles) as Topic[]
const categories = Array.from(new Set(ids.map((id) => articles[id][0])))
const normalize = (s: string) => s.toLocaleLowerCase(t.locale).replaceAll('ё', 'е')
export function Wiki({ topic }: { topic?: Topic }) {
  const [open, setOpen] = useState(false)
  const [query, search] = useState(''),
    [category, filter] = useState(''),
    [chosen, choose] = useState<Topic>(topic ?? 'strategy')
  const shown = ids.filter(
    (id) =>
      (!category || category === articles[id][0]) &&
      normalize(articles[id].slice(0, 7).join(' ')).includes(normalize(query.trim()))
  )
  const current = shown.includes(chosen) ? chosen : shown[0]
  const entry = current && articles[current]
  function go(id: Topic) {
    choose(id)
    search('')
    filter('')
  }
  return (
    <>
      <button
        className={topic ? 'help-topic' : 'wiki-link'}
        title={topic ? articles[topic][2] : t.ministry.wiki}
        aria-label={topic ? t.ministry.help + ' · ' + articles[topic][1] : t.ministry.wiki}
        onClick={() => {
          if (topic) go(topic)
          setOpen(true)
        }}
      >
        {topic ? (
          <CircleHelp size={14} />
        ) : (
          <>
            <BookOpen size={16} />
            {t.ministry.wiki}
          </>
        )}
      </button>
      {open && (
        <Dialog title={t.ministry.wiki} wide onClose={() => setOpen(false)}>
          <div className="wiki-content">
            <div className="wiki-search">
              <input
                type="search"
                autoFocus
                aria-label={l.search}
                placeholder={l.search}
                value={query}
                onChange={(ev) => search(ev.target.value)}
              />
              <select
                aria-label={l.category}
                value={category}
                onChange={(ev) => filter(ev.target.value)}
              >
                <option value="">{l.all}</option>
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            {entry ? (
              <div className="wiki-grid">
                <nav>
                  {shown.map((id) => (
                    <button key={id} aria-current={current === id} onClick={() => choose(id)}>
                      {articles[id][1]}
                    </button>
                  ))}
                </nav>
                <article>
                  <span className="eyebrow">{entry[0]}</span>
                  <h3>{entry[1]}</h3>
                  {l.labels.map((label, i) => (
                    <div key={label}>
                      <strong>{label}</strong>
                      <p>{entry[2 + i]}</p>
                    </div>
                  ))}
                  <strong>{l.links}</strong>
                  <div className="ministry-actions">
                    {[entry[7], entry[8]].map((id) => (
                      <button className="text-btn" key={id} onClick={() => go(id)}>
                        {articles[id][1]}
                      </button>
                    ))}
                  </div>
                </article>
              </div>
            ) : (
              <p role="status">{l.empty}</p>
            )}
          </div>
        </Dialog>
      )}
    </>
  )
}
