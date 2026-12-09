import type { Command } from '../engine/commands'
import type { FailureCode } from '../engine/errors'
import type { World } from '../engine/model'

export interface Request {
  id: number
  previous: World | null
  command: Command
}
export type Response =
  | { id: number; ok: true; state: World }
  | { id: number; ok: false; error: FailureCode }
