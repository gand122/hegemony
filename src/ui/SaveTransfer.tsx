import { useRef, useState, type ChangeEvent } from 'react'
import { Download, Upload } from 'lucide-react'
import { useSession } from '../app/store'
import { simulate } from '../app/workerClient'
import { GameError, type FailureCode } from '../engine/errors'
import type { WorldState } from '../engine/model'
import { encodeSave } from '../engine/saves'
import { formatGameDate, t } from '../i18n'

export function downloadWorld(world: WorldState) {
  const data = new Blob([JSON.stringify(encodeSave(world), null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(data)
  const link = document.createElement('a')
  link.href = url
  const { year, month, day } = world.date
  link.download =
    [
      'hegemony',
      world.player,
      year,
      String(month).padStart(2, '0'),
      String(day).padStart(2, '0'),
    ].join('-') + '.json'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function SaveTransfer({ world, onImported }: { world: WorldState; onImported: () => void }) {
  const { dispatch, busy, error } = useSession()
  const fileInput = useRef<HTMLInputElement>(null)
  const [reading, setReading] = useState(false)
  const [candidate, setCandidate] = useState<WorldState | null>(null)
  const [issue, setIssue] = useState<FailureCode | null>(null)
  const [imported, setImported] = useState(false)
  const blocked = busy || reading || !world.paused || !!error

  async function selectFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setReading(true)
    setCandidate(null)
    setIssue(null)
    setImported(false)
    try {
      const save: unknown = JSON.parse(await file.text())
      setCandidate(await simulate(null, { type: 'restore', save }))
    } catch (reason) {
      setIssue(reason instanceof GameError ? reason.code : 'INVALID_SAVE')
    } finally {
      setReading(false)
    }
  }
  async function confirmImport() {
    if (!candidate) return
    if (await dispatch({ type: 'restore', save: encodeSave(candidate) })) {
      setCandidate(null)
      setImported(true)
      onImported()
    }
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>
          <Download />
          {t.saveFile}
        </h2>
      </div>
      <div className="simulation-body">
        <div className="sim-actions">
          <button className="secondary" onClick={() => downloadWorld(world)}>
            <Download size={15} />
            {t.exportJson}
          </button>
          <button
            className="secondary"
            disabled={blocked}
            onClick={() => fileInput.current?.click()}
          >
            <Upload size={15} />
            {t.importJson}
          </button>
          <input
            ref={fileInput}
            hidden
            aria-label={t.importJson}
            type="file"
            accept=".json,application/json"
            onChange={selectFile}
          />
        </div>
        {!world.paused && <p className="form-hint">{t.pauseForImport}</p>}
        {reading && <p role="status">{t.readingFile}</p>}
        {issue && (
          <p className="replace-note" role="alert">
            {t.errors[issue]}
          </p>
        )}
        {candidate && (
          <div className="import-review">
            <strong>
              {t.countries[candidate.player].name} · {formatGameDate(candidate.date)}
            </strong>
            <p className="form-hint">
              {t.seed} · {candidate.seed}
            </p>
            <p className="replace-note">{t.confirmImportHint}</p>
            <div className="sim-actions">
              <button className="primary" disabled={blocked} onClick={() => void confirmImport()}>
                {t.confirmImport}
              </button>
              <button className="secondary" disabled={busy} onClick={() => setCandidate(null)}>
                {t.cancel}
              </button>
            </div>
          </div>
        )}
        {imported && (
          <p className="form-hint" role="status">
            {t.importSuccess}
          </p>
        )}
      </div>
    </section>
  )
}
