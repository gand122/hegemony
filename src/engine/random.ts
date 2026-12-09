import seedrandom from 'seedrandom'
import { z } from 'zod'

const word = z.int32()
export const rngSchema = z
  .strictObject({ x: word, y: word, z: word, w: word })
  .refine((state) => (state.x | state.y | state.z | state.w) !== 0)
export type RandomState = z.infer<typeof rngSchema>

export function initialSupplyRandom(seed: string, startDay: number) {
  const key = JSON.stringify(['daily-1', seed, 'weekly-supply', startDay])
  return seedrandom.xor128(key, { state: true }).state()
}
export function supplyDelivery(state: RandomState) {
  const random = seedrandom.xor128('', { state })
  return { units: 6 + Math.floor(random() * 3), next: random.state() }
}
