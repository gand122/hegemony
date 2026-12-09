import { execute } from '../engine/engine'
import { GameError } from '../engine/errors'
import type { Request, Response } from './protocol'

self.onmessage = (event: MessageEvent<Request>) => {
  const { id, previous, command } = event.data
  let response: Response
  try {
    response = { id, ok: true, state: execute(previous, command) }
  } catch (error) {
    response = { id, ok: false, error: error instanceof GameError ? error.code : 'INVALID_STATE' }
  }
  self.postMessage(response)
}
