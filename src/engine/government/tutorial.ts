import { elapsedDays, monthIndex } from '../calendar'
import type { GameCommand } from '../commands'
import type { World } from '../model'
import { GameError } from '../errors'
import { applyDay } from '../tick'

export function lesson(w: World, action: Extract<GameCommand, { type: 'lesson' }>['action']) {
  const t = w.government.tutorial
  if (action === 'begin') {
    t.before = null
    t.start = elapsedDays(w.date)
    t.reviewAt = monthIndex(w.date) + 1
    t.step = 'indicators'
  } else if (action === 'skip') t.step = 'skipped'
  else if (t.step !== action) throw new GameError('INVALID_COMMAND')
  else if (action === 'indicators') t.step = 'time'
  else if (action === 'observe') {
    while (elapsedDays(w.date) < t.start + 99 || monthIndex(w.date) < t.reviewAt) applyDay(w)
    t.step = 'review'
  } else if (action === 'review') t.step = 'save'
  else t.step = 'done'
}

export function reflect(w: World, cmd: GameCommand) {
  const t = w.government.tutorial
  if (t.step === 'time' && ['advance', 'stepDay', 'tick'].includes(cmd.type)) t.step = 'strategy'
  if (t.step === 'strategy' && cmd.type === 'strategy') {
    const { gdp, treasury, unemployment } = w.countries[w.player].economy
    t.before = { gdp, treasury, unemployment }
    t.step = 'budget'
  }
  if (t.step === 'budget' && cmd.type === 'setPolicy') t.step = 'delegate'
  if (t.step === 'delegate' && cmd.type === 'delegate' && cmd.mode !== 'manual') {
    t.step = 'observe'
    t.reviewAt = monthIndex(w.date) + 1
  }
  if (
    t.step === 'observe' &&
    elapsedDays(w.date) >= t.start + 99 &&
    monthIndex(w.date) >= t.reviewAt
  )
    t.step = 'review'
}
