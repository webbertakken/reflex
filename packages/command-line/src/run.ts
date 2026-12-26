import { Command, HELP, type Act } from './command.ts'

/** All that the tool has to do with the world. */
export type Around = {
  readonly env: Readonly<Record<string, string | undefined>>
  readonly ask: (request: Request) => Promise<Response>
  /** What is piped in. */
  readonly piped: () => Promise<string>
  readonly say: (words: string) => void
  readonly complain: (words: string) => void
  readonly wait: (time: number) => Promise<unknown>
  readonly nameOfItsOwn: () => string
}

/** How it ends: it was done, it was not, or the command is wrong. */
type End = 0 | 1 | 2

const HOME = 'http://localhost:8787'

const BETWEEN_TWO_LOOKS = 15_000

/** The status of an answer to an agent whose question is still open. */
const NOBODY_CHOSE = 202

type Answer = { readonly status: number; readonly words: string }

/** Runs a command, and gives what the tool ends with: docs/specs/012-command-line/commands.md. */
export const run = async (args: readonly string[], around: Around): Promise<End> => {
  const { env, say, complain, wait } = around
  const reflex = URL.parse(env['REFLEX_URL'] ?? HOME)
  if (reflex === null) {
    complain(`REFLEX_URL has to be an address like ${HOME}.`)
    return 2
  }

  const command = Command.of(args, {
    reflex,
    piped: args.includes('-') ? (await around.piped()).trim() : '',
    agent: env['REFLEX_AGENT'],
    nameOfItsOwn: around.nameOfItsOwn,
  })
  if ('wrong' in command) {
    complain(command.wrong)
    return 2
  }
  if ('helps' in command) {
    say(HELP)
    return 0
  }

  /** Null when nobody answers there. */
  const ask = async (path: string, init: RequestInit = {}): Promise<Answer | null> => {
    const key = env['REFLEX_KEY']
    const headers = { accept: 'text/markdown', ...(key && { authorization: `Bearer ${key}` }) }
    try {
      const answer = await around.ask(new Request(new URL(path, reflex), { ...init, headers }))
      return { status: answer.status, words: (await answer.text()).trimEnd() }
    } catch {
      return null
    }
  }

  const endWith = (answer: Answer | null): End => {
    if (answer !== null && answer.status < 300) {
      say(answer.words)
      return 0
    }
    if (answer === null) complain(`No Reflex answers at ${reflex.origin}. REFLEX_URL says where.`)
    else complain(answer.status === 401 ? `${answer.words} Set REFLEX_KEY.` : answer.words)
    return 1
  }

  const post = (path: string, body: string) => ask(path, { method: 'POST', body })

  /** Asks the same again until somebody chose, also when Reflex is away for a while. */
  const waitForChoice = async (path: string, act: Act): Promise<Answer> => {
    for (;;) {
      await wait(BETWEEN_TWO_LOOKS)
      const answer = await post(path, JSON.stringify(act))
      if (answer !== null && answer.status !== NOBODY_CHOSE) return answer
    }
  }

  if ('reads' in command) return endWith(await ask(command.reads))
  if ('why' in command) return endWith(await post(command.at, 'does=why'))

  const { at, act, waits } = command
  const answer = await post(at, JSON.stringify(act))
  const end = endWith(answer)
  if (waits && answer?.status === NOBODY_CHOSE) return endWith(await waitForChoice(at, act))
  if (end !== 0 || act.does !== 'take') return end

  say('')
  return endWith(await ask(at.replace('/queue/', '/')))
}
