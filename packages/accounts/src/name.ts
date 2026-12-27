const SMALL = /^[\da-z][\da-z-]{0,39}$/

/** At its address something else stands: docs/specs/008-tasks/tasks.md, "The way in for agents". */
const TAKEN = 'queue'

/** What an account may be called: docs/specs/014-accounts/accounts.md, "What an account is". */
export const Name = {
  isOne: (name: string): boolean => SMALL.test(name) && name !== TAKEN,

  /** A name for somebody's account, from the one that they have at GitHub. */
  proposedFor: (name: string): string => name.toLowerCase().replaceAll('_', '-'),
} as const
