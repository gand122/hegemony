import { GameError } from '../errors'
import type { World } from '../model'
import type { ScienceAction } from './model'
import { canQueue, dealBlock } from './rules'

export function scienceDecision(w: World, action: ScienceAction) {
  const s = w.science[w.player]
  function reject(): never {
    throw new GameError('INVALID_COMMAND')
  }
  switch (action.kind) {
    case 'policy':
      s.funding = action.funding
      s.training = action.training
      break
    case 'enqueue':
      if (canQueue(w, action.tech)) reject()
      s.queue.push(action.tech)
      break
    case 'remove':
    case 'prioritize': {
      const index = s.queue.indexOf(action.tech)
      if (index < 0) reject()
      s.queue.splice(index, 1)
      if (action.kind === 'prioritize') s.queue.unshift(action.tech)
      else if (s.joint?.tech === action.tech) s.joint = null
      break
    }
    case 'license':
    case 'joint': {
      const { tech, partner } = action
      if (dealBlock(w, tech, partner, action.kind)) reject()
      if (action.kind === 'joint') s.joint = { tech, partner, months: 0 }
      else s.purchase = { tech, partner }
      break
    }
    case 'cancelLicense':
      if (!s.purchase) reject()
      s.purchase = null
      break
    case 'endJoint':
      if (!s.joint) reject()
      s.joint = null
      break
    case 'control':
      if (action.partner === w.player || s.controls.includes(action.partner) === action.restricted)
        reject()
      if (action.restricted) {
        s.controls.push(action.partner)
        if (s.joint?.partner === action.partner) s.joint = null
      } else s.controls = s.controls.filter((id) => id !== action.partner)
      break
  }
}
