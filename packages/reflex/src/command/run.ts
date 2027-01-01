import { createHash } from 'node:crypto'
import { Command, START_ONE, type Written } from './command.ts'
import { Note, type Waiting } from './note.ts'
import { Pictures, type Files } from './pictures.ts'
import { roundsHere, type Git } from './round-here.ts'
import { withoutCode } from './source-map.ts'
import { work, type AroundWork } from './work.ts'

/** All that the tool has to do with the world. */
export type Around = {
  readonly env: Readonly<Record<string, string | undefined>>
  /** Which version of the command this is. */
  readonly version: string
  /** The time zone of whoever runs it. */
  readonly zone: string
  readonly ask: (request: Request) => Promise<Response>
  /** What is piped in. */
  readonly piped: () => Promise<string>
  /** The source maps in a folder, each with the packed file that it belongs to. */
  readonly mapsIn: (
    folder: string,
  ) => AsyncIterable<{ readonly file: string; readonly text: string }>
  /** The vocabulary, the names or the rounds that a file holds, or undefined when it holds none. */
  readonly writtenIn: (file: string, what: Written) => Promise<unknown>
  readonly git: Git
  /** The notes that nobody took yet. */
  readonly waiting: Waiting
  readonly say: (words: string) => void
  readonly complain: (words: string) => void
  readonly nameOfItsOwn: () => string
} & Files &
  Pick<AroundWork, 'has' | 'start' | 'steps' | 'wait' | 'now'>

/** How it ends: it was done, it was not, or the command is wrong. */
export type End = 0 | 1 | 2

const HOME = 'http://localhost:8787'

const BETWEEN_TWO_LOOKS = 15_000

/** The status while there is no choice yet, or nothing to take. */
const NOT_YET = 202

const TOO_MUCH = 429

/** Whoever has to wait for longer has used up a day or a month, and not a minute. */
const A_MINUTE = 60

/** So many rounds go at once, of which Reflex takes 200. */
const ROUNDS_AT_ONCE = 100

/** What a picture is, by how its file ends. */
const PICTURES = [
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
] as const

/** What the makers hand over of a project. */
type OfMakers = Extract<
  Command,
  { face: string } | { measured: string } | { below: string } | { to: string }
>

const isOfMakers = (command: Command): command is OfMakers =>
  ['face', 'measured', 'below', 'to'].some((field) => field in command)

class NoMap extends Error {}

/** The names in a list as JSON, or null when it is none. */
const namesIn = (words: string): ReadonlySet<string> | null => {
  try {
    const names: unknown = JSON.parse(words)
    return Array.isArray(names) ? new Set(names.map(String)) : null
  } catch {
    return null
  }
}

type Answer = {
  readonly status: number
  readonly words: string
  /** After how many seconds it may be asked again, when it was too much. */
  readonly again: number | null
}

/** What somebody can do when nobody answers. */
const whereElse = ({ REFLEX_URL: named }: Around['env']): string =>
  named === undefined
    ? `Set REFLEX_URL when yours is elsewhere, or start one:\n${START_ONE}`
    : 'REFLEX_URL says where.'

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
    version: around.version,
    piped: args.includes('-') ? (await around.piped()).trim() : '',
    agent: env['REFLEX_AGENT'],
    nameOfItsOwn: around.nameOfItsOwn,
  })
  if ('wrong' in command) {
    complain(command.wrong)
    return 2
  }
  if ('says' in command) {
    say(command.says)
    return 0
  }

  /** Null when nobody answers there. */
  const ask = async (
    path: string,
    init: RequestInit = {},
    accept = 'text/markdown',
  ): Promise<Answer | null> => {
    const key = env['REFLEX_KEY']
    const headers = {
      accept,
      cookie: `reflex-zone=${around.zone}`,
      ...(key && { authorization: `Bearer ${key}` }),
    }
    try {
      const answer = await around.ask(new Request(new URL(path, reflex), { ...init, headers }))
      return {
        status: answer.status,
        words: (await answer.text()).trimEnd(),
        again: answer.status === TOO_MUCH ? Number(answer.headers.get('retry-after')) : null,
      }
    } catch {
      return null
    }
  }

  const endWith = (answer: Pick<Answer, 'status' | 'words'> | null): End => {
    if (answer !== null && answer.status < 300) {
      say(answer.words)
      return 0
    }
    if (answer === null) complain(`No Reflex answers at ${reflex.origin}. ${whereElse(env)}`)
    else complain(answer.status === 401 ? `${answer.words} Set REFLEX_KEY.` : answer.words)
    return 1
  }

  const outcomeOf = (outcome: { readonly said: string } | { readonly wrong: string }): End => {
    if ('said' in outcome) say(outcome.said)
    else complain(outcome.wrong)
    return 'said' in outcome ? 0 : 1
  }

  /** Puts a picture into a file. */
  const look = async ({ photo, into }: Extract<Command, { photo: string }>): Promise<End> => {
    const key = env['REFLEX_KEY']
    const headers = new Headers(key ? { authorization: `Bearer ${key}` } : {})
    const answer = await around
      .ask(new Request(new URL(photo, reflex), { headers }))
      .catch(() => null)
    return answer?.ok
      ? outcomeOf(await Pictures.keep(into, answer, around))
      : endWith(answer && { status: answer.status, words: await answer.text() })
  }

  const post = (path: string, body: string) => ask(path, { method: 'POST', body })

  /** Asks the same again until there is something, also when Reflex is away for a while. */
  const goOn = async (askAgain: () => Promise<Answer | null>): Promise<Answer> => {
    for (;;) {
      await wait(BETWEEN_TWO_LOOKS)
      const answer = await askAgain()
      if (answer !== null && answer.status !== NOT_YET) return answer
    }
  }

  /** Puts something there, and waits for the next minute when this one is used up. */
  const put = async (path: string, body: string): Promise<Answer | null> => {
    const answer = await ask(path, { method: 'PUT', body })
    if (answer === null || answer.again === null || answer.again > A_MINUTE) return answer

    await wait(answer.again * 1000)
    return put(path, body)
  }

  /** The source maps in a folder without the code. One that is none is an error. */
  async function* slimMapsIn(folder: string) {
    for await (const { file, text } of around.mapsIn(folder)) {
      const slim = withoutCode(text)
      if (slim === null) throw new NoMap(`${file}.map in ${folder} is no source map.`)
      yield { file, slim }
    }
  }

  /** Says which packed files there are, and hands over the maps of those that no version had before. */
  const handOver = async ({ below, folder }: { below: string; folder: string }): Promise<End> => {
    const digests: Record<string, string> = {}
    try {
      for await (const { file, slim } of slimMapsIn(folder))
        digests[file] = createHash('sha256').update(slim).digest('hex')
      const all = Object.keys(digests).length
      if (all === 0) {
        complain(`There is no source map in ${folder}: nothing that ends in .js.map.`)
        return 1
      }

      const said = await put(below, JSON.stringify(digests))
      if (said === null || said.status >= 300) return endWith(said)
      const wanted = namesIn(said.words)
      if (wanted === null) {
        complain(`${reflex.origin} did not say which source maps it lacks.`)
        return 1
      }

      for await (const { file, slim } of slimMapsIn(folder)) {
        if (!wanted.has(file)) continue
        const answer = await put(`${below}/${file}`, slim)
        if (answer === null || answer.status >= 300) return endWith(answer)
      }
      const more = wanted.size === 1 ? 'one source map' : `${wanted.size} source maps`
      const others = all - wanted.size
      say(`Reflex has ${more} more.${others === 0 ? '' : ` It had the other ${others} already.`}`)
      return 0
    } catch (error) {
      complain(
        error instanceof NoMap ? error.message : `${folder} cannot be read: ${String(error)}`,
      )
      return 1
    }
  }

  const teach = async ({ to, file, what }: Extract<Command, { to: string }>): Promise<End> => {
    try {
      const written = await around.writtenIn(file, what)
      if (written === undefined) {
        complain(
          `${file} has to export ${what === 'names' ? 'names' : 'a vocabulary'}, or to be JSON.`,
        )
        return 1
      }
      const answer = await ask(to, { method: 'PUT', body: JSON.stringify(written) })
      if (what === 'names' || answer === null || answer.status >= 300) return endWith(answer)
    } catch (error) {
      complain(`${file} cannot be read: ${String(error)}`)
      return 1
    }
    say(`Reflex knows what ${to.slice(1)} may tell.`)
    return 0
  }

  const show = async ({
    face,
    name,
    picture,
  }: Extract<Command, { face: string }>): Promise<End> => {
    const kind =
      picture === null ? null : PICTURES.find(([ending]) => picture.toLowerCase().endsWith(ending))
    if (kind === undefined) {
      complain(`${picture} has to end in .svg or .png.`)
      return 1
    }
    try {
      const shown = picture && kind && `data:${kind[1]};base64,${await around.bytesIn(picture)}`
      return endWith(
        await ask(face, { method: 'PUT', body: JSON.stringify({ name, picture: shown }) }),
      )
    } catch (error) {
      complain(`${picture} cannot be read: ${String(error)}`)
      return 1
    }
  }

  /** Sends what was measured, and says what Reflex makes of it. It ends well whatever that is. */
  const measured = async ({
    measured: path,
    file,
    piped,
  }: Extract<Command, { measured: string }>): Promise<End> => {
    let written: unknown
    try {
      written = piped === null ? await around.writtenIn(file, 'rounds') : JSON.parse(piped)
    } catch (error) {
      complain(`${piped === null ? file : 'What is piped in'} cannot be read: ${String(error)}`)
      return 1
    }
    const here = await roundsHere(written, { git: around.git, env, now: around.now() })
    if (here === null) {
      complain('A round is an object with measurements, or a list of such rounds.')
      return 1
    }

    for (const words of here.beware) complain(words)
    for (let from = 0; from < here.rounds.length; from += ROUNDS_AT_ONCE) {
      const part = here.rounds.slice(from, from + ROUNDS_AT_ONCE)
      const end = endWith(await post(path, JSON.stringify(part)))
      if (end !== 0) return end
    }
    return 0
  }

  const handOverAny = (of: OfMakers): Promise<End> => {
    if ('face' in of) return show(of)
    if ('measured' in of) return measured(of)
    return 'below' in of ? handOver(of) : teach(of)
  }

  const doWith = async (task: Extract<Command, { act: object }>): Promise<End> => {
    const { at, about, act, waits, shows } = task
    const shown = shows === undefined ? null : await Pictures.read(shows, around)
    if (shown !== null && 'wrong' in shown) return outcomeOf(shown)
    const tell = () => post(at, JSON.stringify({ ...act, picture: shown?.data }))
    const answer = await tell()
    const end = endWith(answer)
    if (waits && answer?.status === NOT_YET) return endWith(await goOn(tell))
    if (end !== 0 || act.does !== 'take') return end

    say('')
    return endWith(await ask(about))
  }

  if (isOfMakers(command)) return handOverAny(command)
  if ('notes' in command || 'note' in command)
    return Note.run(command, { ...around, origin: reflex.origin, ask, endWith })
  if ('works' in command) return work(command.works, { ...around, ask })
  if ('reads' in command) {
    const answer = await ask(command.reads)
    const isTooSoon = command.waits && answer?.status === NOT_YET
    return endWith(isTooSoon ? await goOn(() => ask(command.reads)) : answer)
  }
  if ('photo' in command) return look(command)
  if ('why' in command) return endWith(await post(command.at, 'does=why'))

  return doWith(command)
}
