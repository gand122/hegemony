import Dexie, { type Table } from 'dexie'
import { z } from 'zod'
import { GameError } from '../engine/errors'
import { encodeSave } from '../engine/saves'
import type { World } from '../engine/model'

const slotSchema = z.strictObject({
  id: z.literal('active'),
  revision: z.int().positive(),
  save: z.unknown(),
})
type Slot = z.infer<typeof slotSchema>
const db = new Dexie('hegemony-campaign')
db.version(1).stores({ slots: 'id' })
const slots: Table<Slot, string> = db.table('slots')
export async function readSlot() {
  const raw = await slots.get('active')
  if (raw === undefined) return null
  const slot = slotSchema.safeParse(raw)
  if (!slot.success) throw new GameError('INVALID_SAVE')
  return slot.data
}

// Сначала подтверждаем запись, затем разрешаем UI опубликовать новый снимок.
export async function commitSlot(expectedRevision: number, world: World) {
  const save = encodeSave(world)
  return db.transaction('rw', slots, async () => {
    const current = await readSlot()
    if ((current?.revision ?? 0) !== expectedRevision) throw new GameError('STORAGE_CONFLICT')
    const revision = expectedRevision + 1
    await slots.put(slotSchema.parse({ id: 'active', revision, save }))
    return revision
  })
}
