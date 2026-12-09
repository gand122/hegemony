import type { World } from '../engine/model'
import type { Command } from '../engine/commands'
import { GameError } from '../engine/errors'
import type { Request, Response } from '../worker/protocol'

let worker: Worker | undefined
let sequence = 0
const pending = new Map<number, { resolve: (s: World) => void; reject: (error: Error) => void }>()

function stopWorker() {
  worker?.terminate()
  worker = undefined
  for (const job of pending.values()) job.reject(new GameError('WORKER_ERROR'))
  pending.clear()
}

function getWorker() {
  if (worker) return worker
  worker = new Worker(new URL('../worker/simulation.worker.ts', import.meta.url), {
    type: 'module',
  })
  worker.onmessage = ({ data }: MessageEvent<Response>) => {
    const job = pending.get(data.id)
    if (!job) return
    pending.delete(data.id)
    if (data.ok) job.resolve(data.state)
    else job.reject(new GameError(data.error))
  }
  worker.onerror = stopWorker
  worker.onmessageerror = stopWorker
  return worker
}

export function simulate(previous: World | null, command: Command): Promise<World> {
  const id = ++sequence
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject })
    try {
      getWorker().postMessage({ id, previous, command } satisfies Request)
    } catch {
      stopWorker()
    }
  })
}

if (import.meta.hot) import.meta.hot.dispose(stopWorker)
