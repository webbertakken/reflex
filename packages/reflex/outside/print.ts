import { writeSync } from 'node:fs'

/** Says something beside what the program writes, also while the process ends. */
export const say = (words: string): void => {
  try {
    writeSync(2, `${words}\n`)
  } catch {
    // Nobody reads there any more.
  }
}

/** What would be sent, for whoever wants to see it: docs/specs/009-sending/sending.md. */
export const print = (to: string, message: string): void =>
  say(`This would be sent to ${to}:\n${JSON.stringify(JSON.parse(message), null, 2)}`)
