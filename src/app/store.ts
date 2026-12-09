import { create } from 'zustand'
import type { Command } from '../engine/commands'
import { GameError, type FailureCode } from '../engine/errors'
import type { World } from '../engine/model'
import { SAVE_VERSION } from '../engine/saves'
import { commitSlot, readSlot } from '../persistence/database'
import { simulate } from './workerClient'

interface Session {
  world: World | null
  revision: number
  busy: boolean
  error: FailureCode | null
  open: () => Promise<void>
  dispatch: (command: Command) => Promise<boolean>
}
const failure = (e: unknown): FailureCode => (e instanceof GameError ? e.code : 'STORAGE_ERROR')
export const useSession = create<Session>((set, get) => ({
  world: null,
  revision: 0,
  busy: false,
  error: null,
  open: async () => {
    if (get().busy) return
    set({ busy: true, error: null })
    try {
      const row = await readSlot()
      const world = await simulate(
        null,
        row
          ? { type: 'restore', save: row.save }
          : { type: 'start', player: 'RUS', seed: 'HEGEMONY-2027' }
      )
      const migrate = row && (row.save as { version: number }).version !== SAVE_VERSION
      const revision = !row || migrate ? await commitSlot(row?.revision ?? 0, world) : row.revision
      set({ world, revision, busy: false })
    } catch (e) {
      set({ error: failure(e), busy: false })
    }
  },
  dispatch: async (command) => {
    const { world, revision, busy, error } = get()
    if (!world || busy || error) return false
    set({ busy: true })
    try {
      const next = await simulate(world, command)
      const committed = await commitSlot(revision, next)
      set({ world: next, revision: committed, busy: false })
      return true
    } catch (e) {
      set({ error: failure(e), busy: false })
      return false
    }
  },
}))
