export const failureCodes = [
  'INVALID_COMMAND',
  'INVALID_STATE',
  'INVALID_SAVE',
  'FUTURE_SAVE',
  'UNKNOWN_RULESET',
  'NO_CAMPAIGN',
  'STALE_TURN',
  'STORAGE_CONFLICT',
  'STORAGE_ERROR',
  'WORKER_ERROR',
] as const
export type FailureCode = (typeof failureCodes)[number]

export class GameError extends Error {
  constructor(public readonly code: FailureCode) {
    super(code)
  }
}
