import { parseArgs, type ParseArgsConfig } from 'node:util'
import { Address } from './address.ts'
import { Note, NOTE_OPTIONS, type NoteCommand, type NoteOptions } from './note.ts'
import { REPORT_OPTIONS, ReportEnd } from './report-end.ts'
import type { Work } from './work.ts'

/** What Reflex is asked for: the text at a path, or something to be done there. */
export type Command =
  | { readonly reads: string; readonly waits?: boolean }
  /**
   * What an agent does with a task, at the path that takes it, and where that task can be read. `shows` is the
   * file of a picture for whoever reported it.
   */
  | {
      readonly at: string
      readonly about: string
      readonly act: Act
      readonly waits: boolean
      readonly shows?: string
    }
  /** A picture that somebody reported with, and the file that it goes to, which gets its ending. */
  | { readonly photo: string; readonly into: string }
  /** What a person asks at a fact. */
  | { readonly at: string; readonly why: true }
  /** What the makers hand over: the source maps in a folder, of a version at this path. */
  | { readonly below: string; readonly folder: string }
  /** And all that a project may tell, or what its events are called, out of a file, to be put at this path. */
  | { readonly to: string; readonly file: string; readonly what: Written }
  /** What people call a project, and the picture that they know it by, to be put at this path. */
  | { readonly face: string; readonly name: string; readonly picture: string | null }
  /** What the makers measured, out of a file or as it was piped in. */
  | { readonly measured: string; readonly file: string; readonly piped: string | null }
  /** What an agent writes into the daybook. */
  | NoteCommand
  /** What starts an agent for each task. */
  | { readonly works: Work }
  /** What it says of itself, for which nobody is asked. */
  | { readonly says: string }

/** What the makers write in a file. */
export type Written = 'vocabulary' | 'names' | 'rounds'

export type Act = { readonly agent: string; readonly does: string } & Readonly<
  Record<string, string | number | boolean | readonly string[]>
>

export type Wrong = { readonly wrong: string }

/** What there is besides the words on the command line. */
export type Beside = {
  /** Which version of the command this is. */
  readonly version: string
  /** Where Reflex runs. */
  readonly reflex: URL
  /** What the agent is called when the command line does not say so. */
  readonly agent: string | undefined
  readonly nameOfItsOwn: () => string
  /** What is piped in, for a command that has - in the place of its words. */
  readonly piped: string
}

/** Where it says how somebody starts a Reflex. */
export const START_ONE =
  'https://github.com/webbertakken/reflex/blob/main/docs/instructions/open-a-reflex.md'

export const HELP = `Reflex: what goes wrong in a project, and the work that comes of it.

  reflex list [project] [--wait]    what is on the queue: first what can be taken
  reflex show [address]             the text of a page, or of the first one
  reflex find <words>               the projects, problems and events with these words

  reflex take <address>             take a task, and see all that is known of it
  reflex alive <address>            give a sign of life, at least once an hour
  reflex ask <address> <words> --choice <words> --choice <words> [--wait]
                                    ask a person to choose; the first is your own pick
  reflex done <address> <version> [--found <words>] [--noticed <words>]
                                    say which version holds the repair, what was wrong, and
                                    what somebody could not do, as in "could not open a room";
                                    with --tell when people wrote about it, for them to read
  reflex answer <address> <words>   answer a why
  reflex back <address> <words>     give a task back, and say why

  reflex picture <address> <file>   the picture that somebody reported with, in a file
  reflex done <address> <version> --tell <words> [--points <1 to 3>] [--picture <file>]
                                    end a report: what its reporter reads once that version is out,
                                    what it earns them, and how it looks now
  reflex decline <address> --tell <words> [--picture <file>]
                                    end it when it will not be done, with the reason
  reflex join <address> <other> [--new]
                                    let it go with a problem, as in 51, or with reports/7: whoever ends
                                    that answers its reporter too, and --new is for what only they told

  reflex work <project> [--a-day <10>] [--hours <2>] -- <your agent>
                                    start your agent for each task, and do so until it is stopped

  reflex note <project> <words> [--title <words>] [--kind <lesson, idea, left or said>]
       [--about <address>]          write down what you did, found or learned, and what it is about:
                                    a problem like 51, a version, happened/build/end or measured/map
  reflex note <its address> --about <address>, or --undo within the hour
                                    say later what it is about, or take it back
  reflex show <project>/days        the daybook: what was written and repaired, a day at a time;
                                    days/2026-12-31 is one day, and days/lessons has every lesson

  reflex why <address>              ask why a fact is as it is, for the person you work for

  reflex vocabulary <project> <file>
                                    hand over all that a project may tell
  reflex names <project> <file>     hand over what its events are called, their groups, timings and steps
  reflex face <project> <name> [<picture>]
                                    say what people call it, with an SVG or a PNG of at most 8 KB
  reflex measured <project> <file>  send what you measured, with the commit that it was measured at
  reflex maps <project> <version> <folder>
                                    hand over the source maps of a site, without its code

An address is what a text calls a thing by: harbour, harbour/51, harbour/51/errors, harbour/reports/12.
A hosted Reflex has the account before that: mona/harbour/51.
With - in the place of the words they are read from what is piped in.

  --as <name>, or REFLEX_AGENT      who you are; each session has a name of its own
  REFLEX_URL                        where Reflex runs, or http://localhost:8787
  REFLEX_KEY                        the key of your account, for a hosted one
  --version                         which version of reflex this is

How a Reflex of your own is started, on your machine or at Cloudflare:
${START_ONE}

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

/** What an agent does with a task, and which field its words are for. */
const ACTS: Readonly<Record<string, { readonly does: string; readonly field?: string }>> = {
  take: { does: 'take' },
  alive: { does: 'alive' },
  ask: { does: 'ask', field: 'words' },
  done: { does: 'done', field: 'version' },
  decline: { does: 'decline' },
  answer: { does: 'answer', field: 'words' },
  back: { does: 'give back', field: 'why' },
  join: { does: 'join', field: 'to' },
}

const OPTIONS = {
  as: { type: 'string' },
  choice: { type: 'string', multiple: true },
  found: { type: 'string' },
  noticed: { type: 'string' },
  new: { type: 'boolean' },
  ...REPORT_OPTIONS,
  ...NOTE_OPTIONS,
  wait: { type: 'boolean' },
  help: { type: 'boolean', short: 'h' },
  version: { type: 'boolean', short: 'v' },
} as const

const partsOf = <const Known extends NonNullable<ParseArgsConfig['options']>>(
  args: readonly string[],
  options: Known,
) => {
  try {
    return parseArgs({ args: [...args], options, allowPositionals: true })
  } catch (error) {
    const said = String(error).replace(/^[^:]*: /, '')
    const unknown = /^Unknown option '(.*?)'/.exec(said)?.[1]
    return wrong(unknown === undefined ? said : `There is no option ${unknown}.`)
  }
}

type Options = ReportEnd &
  NoteOptions & {
    readonly as?: string
    readonly choice?: string[]
    readonly found?: string
    readonly noticed?: string
    readonly new?: boolean
    readonly wait?: boolean
    readonly version?: boolean
  }

/** Why a command has no such option, or null when all is well. */
const misused = (name: string, options: Options): Wrong | null => {
  const { choice, wait, version, found, noticed } = options
  if (version) return wrong('--version stands alone, and says which version of reflex this is.')
  if (choice && name !== 'ask') return wrong('Only ask has --choice.')
  if ((found ?? noticed) !== undefined && name !== 'done') {
    return wrong('Only done has --found and --noticed.')
  }
  if (options.new && name !== 'join') return wrong('Only join has --new.')
  const misuse = Note.misused(name, options) ?? ReportEnd.misused(name, options)
  if (misuse !== null) return wrong(misuse)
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
  const at = Address.ofAct(link.pathname)
  if (at === null) return wrong(`${address} is no task: that is one like harbour/51.`)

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
    at,
    about: link.pathname,
    act: {
      agent: called,
      does,
      ...(field && { [field]: said }),
      ...(name === 'ask' && { choices, pick: 0 }),
      ...(options.found !== undefined && { found: options.found }),
      ...(options.noticed !== undefined && { noticed: options.noticed }),
      ...(options.new && { isNew: true }),
      ...ReportEnd.fields(options, piped),
    },
    ...(options.picture !== undefined && { shows: options.picture }),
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

const writtenOf = (
  what: Exclude<Written, 'rounds'>,
  words: readonly string[],
  reflex: URL,
): Command | Wrong => {
  const [project, file, ...more] = words
  if (project === undefined || file === undefined || more.length > 0) {
    return wrong(`Say of what: reflex ${what} harbour src/${what}.ts.`)
  }
  const link = linkTo(project, reflex)
  if ('wrong' in link) return link
  return { to: `${link.pathname}${what === 'names' ? '/names' : ''}`, file, what }
}

const faceOf = (words: readonly string[], reflex: URL): Command | Wrong => {
  const [project, name, picture = null, ...more] = words
  if (project === undefined || name === undefined || more.length > 0) {
    return wrong('Say of what: reflex face harbour "The harbour" logo.svg.')
  }
  const link = linkTo(project, reflex)
  return 'wrong' in link ? link : { face: `${link.pathname}/face`, name, picture }
}

const measuredOf = (words: readonly string[], { reflex, piped }: Beside): Command | Wrong => {
  const [project, file, ...more] = words
  if (project === undefined || file === undefined || more.length > 0) {
    return wrong('Say of what: reflex measured harbour round.json.')
  }
  const link = linkTo(project, reflex)
  if ('wrong' in link) return link
  return { measured: `${link.pathname}/rounds`, file, piped: file === '-' ? piped : null }
}

const noteOf = (
  [address = '', ...words]: readonly string[],
  options: Options,
  { reflex, agent = '', piped }: Beside,
): Command | Wrong => {
  const link = linkTo(address, reflex)
  if ('wrong' in link) return link
  const said = words.map((word) => (word === '-' ? piped : word)).join(' ')
  return Note.of(link.pathname, said, options, options.as ?? agent)
}

const A_NUMBER = /^[1-9]\d{0,3}$/

/** What stands after `--` is the agent, with options of its own. */
const workOf = (args: readonly string[], reflex: URL): Command | Wrong => {
  const end = args.indexOf('--')
  const agent = end === -1 ? [] : args.slice(end + 1)
  const options = {
    'a-day': { type: 'string' },
    hours: { type: 'string' },
    help: OPTIONS.help,
  } as const
  const parts = partsOf(end === -1 ? args : args.slice(0, end), options)
  if ('wrong' in parts) return parts

  const { positionals, values } = parts
  if (values.help) return { says: HELP }
  const [project, ...more] = positionals
  if (project === undefined || more.length > 0 || agent.length === 0) {
    return wrong('Say for what, and who does it: reflex work harbour -- claude -p.')
  }
  const { 'a-day': aDay = '10', hours = '2' } = values
  if (!A_NUMBER.test(aDay) || !A_NUMBER.test(hours)) {
    return wrong('--a-day and --hours are whole numbers from 1.')
  }
  const link = linkTo(project, reflex)
  if ('wrong' in link) return link
  return {
    works: { project: link.pathname.slice(1), agent, aDay: Number(aDay), hours: Number(hours) },
  }
}

const pictureOf = (words: readonly string[], reflex: URL): Command | Wrong => {
  const [address, into, ...more] = words
  if (address === undefined || into === undefined || more.length > 0) {
    return wrong('Say of what, and where to: reflex picture harbour/reports/12 report-12.')
  }
  const link = linkTo(address, reflex)
  if ('wrong' in link) return link
  const photo = Address.ofPicture(link.pathname)
  return photo === null
    ? wrong(`${address} is no report: that is one like harbour/reports/12.`)
    : { photo, into }
}

/** What asks for a text, or why a fact is as it is. */
const questionOf = (
  name: string,
  words: readonly string[],
  { wait }: Options,
  reflex: URL,
): Command | Wrong => {
  const [address = ''] = words
  if (name === 'find') return { reads: `/?${new URLSearchParams({ find: words.join(' ') })}` }
  if (!['list', 'show', 'why'].includes(name)) return wrong(`There is no command ${name}.`)
  if (words.length > 1) return wrong(`${name} takes one address.`)

  const link = linkTo(address, reflex)
  if ('wrong' in link) return link
  const { pathname, search } = link
  if (name === 'show') return { reads: `${pathname}${search}` }
  if (name === 'list') {
    const reads = pathname === '/' ? '/queue' : `${pathname}/queue`
    return { reads, waits: wait ?? false }
  }
  return pathname === '/'
    ? wrong('Say at which fact: reflex why harbour/51/errors.')
    : { at: pathname, why: true }
}

export const Command = {
  of: (args: readonly string[], beside: Beside): Command | Wrong => {
    if (args[0] === 'work') return workOf(args.slice(1), beside.reflex)
    const parts = partsOf(args, OPTIONS)
    if ('wrong' in parts) return parts

    const { positionals, values } = parts
    const [name, ...words] = positionals
    if (name === 'help' || values.help) return { says: HELP }
    if (name === undefined) return { says: values.version ? beside.version : HELP }
    const misuse = misused(name, values)
    if (misuse !== null) return misuse
    if (name === 'maps') return mapsOf(words, beside.reflex)
    if (name === 'picture') return pictureOf(words, beside.reflex)
    if (name === 'face') return faceOf(words, beside.reflex)
    if (name === 'measured') return measuredOf(words, beside)
    if (name === 'note') return noteOf(words, values, beside)
    if (name === 'vocabulary' || name === 'names') return writtenOf(name, words, beside.reflex)
    if (Object.hasOwn(ACTS, name)) return actOf(name, words, values, beside)
    return questionOf(name, words, values, beside.reflex)
  },
} as const
