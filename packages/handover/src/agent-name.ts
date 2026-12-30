import { capital } from './capital.ts'

/** What a program adds so that no two agents share a name: the moment of a task, or some random signs. */
const MOMENT = /-\d{10,}$/
const SIGNS = /-(?=[a-f]*\d)[\da-f]{4,}$/

/**
 * What people call an agent, for it chose its name to be told apart from the next one: `runa-0f0c` is Runa.
 * One made for a task has the address of that in it too, as in `runa-mona-harbour-3-1798575730868`.
 */
export const agentName = (name: string): string => {
  const known = MOMENT.test(name) ? name.replace(/-.*$/s, '') : name.replace(SIGNS, '')
  if (known === name) return name
  return /\p{L}/u.test(known) ? capital(known) : 'An agent'
}
