import { elapsedDays } from '../engine/calendar'
import { useSession } from './store'

// Время браузера определяет только задержку между командами. Новый таймер ставится после записи.
export function connectClock() {
  let timer: ReturnType<typeof setTimeout> | undefined
  function scheduleTick() {
    clearTimeout(timer)
    const { world, busy, error, dispatch } = useSession.getState()
    if (!world || world.paused || busy || error) return
    const expectedDay = elapsedDays(world.date)
    timer = setTimeout(() => {
      void dispatch({ type: 'tick', expectedDay })
    }, 1000 / world.speed)
  }
  const unsubscribe = useSession.subscribe(scheduleTick)
  scheduleTick()
  return () => {
    unsubscribe()
    clearTimeout(timer)
  }
}
