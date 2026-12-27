import { execFile } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, resolve } from 'node:path'
import process from 'node:process'
import { createInterface } from 'node:readline'
import { promisify } from 'node:util'
import { Repository, SharedNumber, type EventOf } from '@reflex/counting'
import { handOver } from '../outside/hand-over.ts'
import { print, say } from '../outside/print.ts'
import { runtime } from '../outside/runtime.ts'
import { Consent, type Answer } from '../src/program/consent.ts'
import { fileOfAnswer, projectIn } from '../src/program/project.ts'
import { RunsOn } from '../src/program/runs-on.ts'
import { Surroundings } from '../src/program/surroundings.ts'
import { ToolRun } from '../src/program/tool-run.ts'
import { ToolVocabulary, type SaidOfTool } from '../src/program/tool-vocabulary.ts'

export { ToolVocabulary, type SaidOfTool }

type WayOf<Words extends ToolVocabulary> = keyof Words['ways'] & string

export type ToldByTool<Words extends ToolVocabulary> = {
  /** The address of the project at Reflex, such as `https://reflex.example/mona/harbour`. */
  readonly reflex: string | null
  /** The version of the tool; null while its makers work on it, and then nothing is told. */
  readonly version: string | null
  /** The same as what the makers hand to Reflex. */
  readonly vocabulary: Words
  /** Where somebody reads more about what is told. */
  readonly about?: string
  /** Whether this run may ask, which one that says how the switch stands had better not. */
  readonly asks?: boolean
} & ('terminal' | 'pipeline' extends WayOf<Words>
  ? { readonly way?: WayOf<Words> }
  : { readonly way: WayOf<Words> })

const git = async (...args: readonly string[]): Promise<string | null> =>
  promisify(execFile)('git', args, { timeout: 1000, windowsHide: true }).then(
    ({ stdout }) => stdout.trim(),
    () => null,
  )

const remembered = (file: string): Answer | null => {
  try {
    return Consent.remembered(readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

const remember = (file: string, answer: Answer): boolean => {
  try {
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, `${answer}\n`)
    return true
  } catch {
    return false
  }
}

/** Where a folder really lies, for git follows links as well. One that is not there has no other place. */
const placeOf = (path: string): string => {
  try {
    return realpathSync.native(path)
  } catch {
    return resolve(path)
  }
}

/** What somebody types, or null when they break off. */
const ask = async (question: string): Promise<string | null> => {
  // The terminal itself keeps its hands on Ctrl+C this way.
  const lines = createInterface({ input: process.stdin, output: process.stderr, terminal: false })
  try {
    const typed = new Promise<string>((answer) => lines.question(question, answer))
    return await Promise.race([typed, once(lines, 'close').then(() => null)])
  } finally {
    lines.close()
  }
}

/**
 * Tells Reflex of this run once it ends, if whoever runs it lets it:
 * docs/specs/009-sending/tool.md. Call it once, before the tool does anything else.
 */
export const tellReflex = async <const Words extends ToolVocabulary>({
  reflex,
  version,
  vocabulary,
  about,
  asks = true,
  ...told
}: ToldByTool<Words>) => {
  const { env } = process
  const args = process.argv.slice(2)
  const project = reflex === null ? null : projectIn(reflex)
  const file = fileOfAnswer(project?.whole ?? '', {
    env,
    platform: process.platform,
    home: homedir(),
  })
  const isPipeline = Surroundings.isPipeline(env)
  const cause = Surroundings.cause(env)
  const more = about === undefined ? '' : ` More: ${about}`

  const decide = async (): Promise<Answer | 'print'> => {
    const consent = Consent.of({
      said: Surroundings.said(env, args),
      cause,
      isPipeline,
      answered: remembered(file),
      canAsk: asks && process.stdin.isTTY && process.stderr.isTTY,
    })
    if (consent !== 'ask') return consent

    const typed = await ask(
      `May ${project?.name} tell its makers which command you run and what goes wrong?\n` +
        `It never tells who you are, nor any word of yours, and REFLEX_TELEMETRY=print shows it all.${more} [y/N] `,
    )
    if (typed === null) {
      say('')
      return 'off'
    }
    const answer = Consent.read(typed)
    remember(file, answer)
    return answer
  }

  const canTell = reflex !== null && project !== null && version !== null
  let standing = canTell ? await decide() : 'off'
  if (standing === 'on' && isPipeline)
    say(
      `${project?.name} tells its makers which command ran and what went wrong, and never whose it was. ` +
        `REFLEX_TELEMETRY=0 turns that off.${more}`,
    )

  /** The address of the repository, which stays on this machine: only its number is told. */
  const addressHere = async (): Promise<string | null> => {
    const remote = (await git('remote', 'get-url', 'origin')) ?? Surroundings.remote(env)
    return remote === null ? null : Repository.address(remote)
  }
  const address = standing === 'off' ? null : await addressHere()
  const way = told.way ?? (isPipeline ? 'pipeline' : 'terminal')
  const repository =
    address === null ? null : { number: await SharedNumber.of(project?.whole ?? '', address), way }

  const run = ToolRun.of(vocabulary, {
    version: version ?? '',
    by: cause,
    args,
    on: RunsOn.of(runtime(), vocabulary.platforms),
    repository,
  })

  process.on('uncaughtExceptionMonitor', run.error)
  process.on('exit', (code) => {
    if (reflex === null || standing === 'off') return
    const message = run.ended(code === 0 ? 'well' : 'badly')
    if (standing === 'print') print(reflex, message)
    else handOver(reflex, null, message)
  })

  return {
    /** Something that happened, in the words of the vocabulary. */
    event: (...event: EventOf<Words['events']>): void => run.event(...event),

    /** An error that the tool caught itself. */
    error: (thrown: unknown): void => run.error(thrown),

    /** What the run does from now on, so that an error is told with it. */
    step: (step: Words['steps'][number]): void => run.step(step),

    /** A folder of the repository that the tool runs on. Only a shared number of it is told. */
    folder: async (path: string): Promise<void> => {
      const root = address === null ? null : await git('rev-parse', '--show-toplevel')
      const folder =
        address === null || root === null ? null : Repository.folder(address, root, placeOf(path))
      if (folder !== null) run.folder(await SharedNumber.of(project?.whole ?? '', folder))
    },

    /** Whether this run is told. */
    isOn: (): boolean => standing === 'on',

    /** The switch, which this machine remembers from now on. It says whether that was done. */
    turn: (to: 'on' | 'off'): boolean => {
      if (to === 'off') standing = 'off'
      return project !== null && remember(file, to)
    },
  }
}
