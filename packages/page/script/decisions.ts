let made = 0
let last: Promise<unknown> = Promise.resolve()

/** Every decision goes to the server by this, so that nothing older is shown after it. */
export const decided = <Answer>(decision: Promise<Answer>): Promise<Answer> => {
  made += 1
  last = Promise.allSettled([last, decision])
  return decision
}

/** Asks the server for something, and once more when somebody decided anything meanwhile. */
export const askedSince = async <Answer>(ask: () => Promise<Answer>): Promise<Answer> => {
  await last
  const before = made
  const answer = await ask()
  return made === before ? answer : askedSince(ask)
}
