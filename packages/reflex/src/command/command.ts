import { parseArgs } from 'node:util'

/** What Reflex is asked for: the text at a path, or something to be done there. */
export type Command =
  | { readonly reads: string; readonly waits?: boolean }
  /** What an agent does with a task, at the path that takes it, and where that task can be read. */
  | { readonly at: string; readonly about: string; readonly act: Act; readonly waits: boolean }
  /** What a person asks at a fact. */
  | { readonly at: string; readonly why: true }
  /** What the makers hand over: the source maps in a folder, of a version at this path. */
  | { readonly below: string; readonly folder: string }
  /** And all that a project may tell, or what its events are called, out of a file, to be put at this path. */
  | { readonly to: string; readonly file: string; readonly what: Written }
  | { readonly helps: true }

/** What the makers write in a file. */
export type Written = 'vocabulary' | 'names'

export type Act = { readonly agent: string; readonly does: string } & Readonly<
  Record<string, string | number | readonly string[]>
>

export type Wrong = { readonly wrong: string }

/** What there is besides the words on the command line. */
export type Beside = {
  /** Where Reflex runs. */
  readonly reflex: URL
  /** What the agent is called when the command line does not say so. */
  readonly agent: string | undefined
  readonly nameOfItsOwn: () => string
  /** What is piped in, for a command that has - in the place of its words. */
  readonly piped: string
}

export const HELP = `Reflex: what goes wrong in a project, and the work that comes of it.

  reflex list [project] [--wait]    what is on the queue: first what can be taken
  reflex show [address]             the text of a page, or of the first one
  reflex find <words>               the projects, problems and events with these words

  reflex take <address>             take a task, and see all that is known of it
  reflex alive <address>            give a sign of life, at least once an hour
  reflex ask <address> <words> --choice <words> --choice <words> [--wait]
                                    ask a person to choose; the first is your own pick
  reflex done <address> <version>   say which version holds the repair
  reflex answer <address> <words>   answer a why
  reflex back <address> <words>     give a task back, and say why

  reflex why <address>              ask why a fact is as it is, for the person you work for

  reflex vocabulary <project> <file>
                                    hand over all that a project may tell
  reflex names <project> <file>     hand over what its events are called, and their groups
  reflex maps <project> <version> <folder>
                                    hand over the source maps of a site, without its code

An address is what a text calls a thing by: harbour, harbour/51, harbour/51/errors.
A hosted Reflex has the account before that: mona/harbour/51.
With - in the place of the words they are read from what is piped in.

  --as <name>, or REFLEX_AGENT      who you are; each session has a name of its own
  REFLEX_URL                        where Reflex runs, or http://localhost:8787
  REFLEX_KEY                        the key of your account, for a hosted one

How a project comes to tell Reflex something, step by step, for whoever sets it up:
https://github.com/webbertakken/reflex/blob/main/docs/instructions/set-up-telemetry.md

How an agent does a task, and how to set up what starts one:
https://github.com/webbertakken/reflex/blob/main/docs/instructions/do-a-task.md
https://github.com/webbertakken/reflex/blob/main/docs/instructions/set-up-agents.md`

const wrong = (words: string): Wrong => ({ wrong: words })

/** The link to an address in this Reflex, or why it is none. */
const linkTo = (address: string, reflex: URL): URL | Wrong => {
  const link = URL.parse(address.replace(/^(?!https?:)\/*/, '/'), reflex)
  if (link === null) return wrong(`${address} is no address.`)
  return link.origin === reflex.origin
    ? link
    : wrong(`${address} is of another Reflex than ${reflex.origin}. Set REFLEX_URL to ask that.`)
}

/** A project, with its account where there is one, and within it a number or a month. No project begins with a digit. */
const TASK = /^\/(?<project>(?:[^/]+\/)?[a-z][^/]*)\/(?<within>\d.*)$/

/** What an agent does with a task, and which field its words are for. */
const ACTS: Readonly<Record<string, { readonly does: string; readonly field?: string }>> = {
  take: { does: 'take' },
  alive: { does: 'alive' },
  ask: { does: 'ask', field: 'words' },
  done: { does: 'done', field: 'version' },
  answer: { does: 'answer', field: 'words' },
  back: { does: 'give back', field: 'why' },
}

const OPTIONS = {
  as: { type: 'string' },
  choice: { type: 'string', multiple: true },
  wait: { type: 'boolean' },
  help: { type: 'boolean', short: 'h' },
} as const

const partsOf = (args: readonly string[]) => {
  try {
    return parseArgs({ args: [...args], options: OPTIONS, allowPositionals: true })
  } catch (error) {
    return wrong(String(error).replace(/^[^:]*: /, ''))
  }
}

type Options = { readonly as?: string; readonly choice?: string[]; readonly wait?: boolean }

/** Why a command has no such option, or null when all is well. */
const misused = (name: string, { choice, wait }: Options): Wrong | null => {
  if (choice && name !== 'ask') return wrong('Only ask has --choice.')
  return wait && name !== 'ask' && name !== 'list' ? wrong('Only ask and list have --wait.') : null
}

const actOf = (
  name: string,
  [address, ...words]: readonly string[],
  options: Options,
  { reflex, agent = '', nameOfItsOwn, piped }: Beside,
): Command | Wrong => {
  const { does, field } = { does: '', ...ACTS[name] }
  if (address === undefined) return wrong(`Say which task: reflex ${name} harbour/51.`)

  const link = linkTo(address, reflex)
  if ('wrong' in link) return link
  const { project, within } = TASK.exec(link.pathname)?.groups ?? {}
  if (within === undefined) return wrong(`${address} is no task: that is one like harbour/51.`)

  const said = words.map((word) => (word === '-' ? piped : word)).join(' ')
  if (field === undefined && said !== '') return wrong(`${name} takes an address alone.`)
  if (field !== undefined && said === '') return wrong(`${name} needs its ${field} as well.`)

  const called = options.as ?? agent
  if (called === '') {
    return wrong(
      `Say who you are, for each session has a name of its own. Go on with: --as ${nameOfItsOwn()}`,
    )
  }

  const choices = options.choice ?? []
  return {
    at: `/${project}/queue/${within}`,
    about: link.pathname,
    act: {
      agent: called,
      does,
      ...(field && { [field]: said }),
      ...(name === 'ask' && { choices, pick: 0 }),
    },
    waits: options.wait ?? false,
  }
}

const mapsOf = (words: readonly string[], reflex: URL): Command | Wrong => {
  const [project, version, folder, ...more] = words
  if (project === undefined || version === undefined || folder === undefined || more.length > 0) {
    return wrong('Say of what: reflex maps harbour 1.0.4 dist.')
  }
  const link = linkTo(project, reflex)
  return 'wrong' in link ? link : { below: `${link.pathname}/maps/${version}`, folder }
}

const writtenOf = (what: Written, words: readonly string[], reflex: URL): Command | Wrong => {
  const [project, file, ...more] = words
  if (project === undefined || file === undefined || more.length > 0) {
    return wrong(`Say of what: reflex ${what} harbour src/${what}.ts.`)
  }
  const link = linkTo(project, reflex)
  if ('wrong' in link) return link
  return { to: `${link.pathname}${what === 'names' ? '/names' : ''}`, file, what }
}

export const Command = {
  of: (args: readonly string[], beside: Beside): Command | Wrong => {
    const parts = partsOf(args)
    if ('wrong' in parts) return parts

    const { positionals, values } = parts
    const [name, ...words] = positionals
    if (name === undefined || name === 'help' || values.help) return { helps: true }
    const misuse = misused(name, values)
    if (misuse !== null) return misuse
    if (name === 'maps') return mapsOf(words, beside.reflex)
    if (name === 'vocabulary' || name === 'names') return writtenOf(name, words, beside.reflex)
    if (Object.hasOwn(ACTS, name)) return actOf(name, words, values, beside)

    const [address = ''] = words
    if (name === 'find') return { reads: `/?${new URLSearchParams({ find: words.join(' ') })}` }
    if (!['list', 'show', 'why'].includes(name)) return wrong(`There is no command ${name}.`)
    if (words.length > 1) return wrong(`${name} takes one address.`)

    const link = linkTo(address, beside.reflex)
    if ('wrong' in link) return link
    const { pathname, search } = link
    if (name === 'show') return { reads: `${pathname}${search}` }
    if (name === 'list') {
      const reads = pathname === '/' ? '/queue' : `${pathname}/queue`
      return { reads, waits: values.wait ?? false }
    }
    return pathname === '/'
      ? wrong('Say at which fact: reflex why harbour/51/errors.')
      : { at: pathname, why: true }
  },
} as const
