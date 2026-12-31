import { Day, type ProjectEvent, SharedNumber, Visitor, type VisitorWord } from '@reflex/counting'
import { Version } from '@reflex/problems'
import { fields, listOf, Reader, shortText, wholeNumber, type Reading } from '@reflex/reading'
import { PackedSpot, SourceSpot } from '@reflex/spots'
import * as v from 'valibot'
import { LeftOut, type Taken } from './left-out.ts'
import type { Vocabulary } from './vocabulary.ts'

const MOST = 100
const MOST_SPOTS = 10
const MOST_EARLIER = 4
const MOST_OF_A_SERVER = 10_000
const MOST_LINES = 1000
const MOST_CODE = 200

/** A visit tells one word for a day, a week and a month, and two more for a month. */
const MOST_WORDS_OF_A_VISIT = 5

/** Where a project runs. */
export type Place = 'machine' | 'browser' | 'server'

export type Cause = 'person' | 'pipeline' | 'agent' | 'test'

export type ToldError = {
  readonly step: string
  /** A known sentence of the project. An error without one is unknown. */
  readonly words?: string
  /** What it ran on, each with its version, or null where that is not known. */
  readonly on: { readonly [platform: string]: string | null }
  /** The page of a site that it happened on, as the vocabulary has it. */
  readonly page?: string
  /** How often it came, when a server says so; else once. */
  readonly times?: number
  /** Where in the packed code of a site or a server it arose, or in the source of a server, the last call first. */
  readonly at?: readonly PackedSpot[]
  /** The same of each unknown error that this visit told in this step before. */
  readonly earlier?: readonly (readonly PackedSpot[])[]
}

/** An event of a server that came so many times. */
export type TimedEvent<Event = ProjectEvent> = { readonly event: Event; readonly times: number }

/** An event as somebody sent it, before anybody knows whether it is on a list. */
export type SentEvent = readonly unknown[]

export type ToldRepository = {
  readonly number: SharedNumber
  readonly way: string
  readonly folders: readonly SharedNumber[]
}

export type ToldVisit = { readonly day: Day; readonly tells: readonly VisitorWord[] }

export type LogLine = {
  readonly at: number
  readonly level: 'error' | 'warn' | 'info' | 'debug'
  readonly from: string
  readonly line: string
}

/** Rows of code around a place that a line names, for the code is on the machine of who sends it. */
export type CodeTold = {
  readonly file: string
  readonly line: number
  readonly first: number
  readonly rows: readonly string[]
}

export type Batch = { readonly of: string; readonly number: number }

/** What a project tells Reflex in one go: docs/specs/009-sending/messages.md. */
export type Message<Event = ProjectEvent> = {
  readonly version: string
  readonly by: Cause
  /** How many runs began with it. */
  readonly runs: number
  readonly events: readonly (Event | TimedEvent<Event>)[]
  readonly errors: readonly ToldError[]
  readonly logs: readonly LogLine[]
  readonly code: readonly CodeTold[]
  /** Which of its sender's messages with lines it is, so that none is counted twice. */
  readonly batch?: Batch
} & (
  | { readonly place: 'machine'; readonly repository?: ToldRepository }
  | { readonly place: 'browser'; readonly visitor?: ToldVisit }
  | { readonly place: 'server' }
)

/** Reads what a project sent, by the clock of Reflex, and says what is left out of it. */
export type ReadMessage = (
  text: string,
  now: Date,
) => Taken | Extract<Reading<Message>, { readonly refused: string }>

const versionName = (needs: string) => v.pipe(v.string(needs), v.check(Version.isName, needs))

const sharedNumber = wholeNumber(
  1,
  SharedNumber.last,
  'has to be a shared number, from 1 to 16,384',
)

const oneRun = v.optional(wholeNumber(0, 1, 'has to be 0 or 1'), 0)

const A_DAY = 'has to be today or yesterday'

const visitor = fields({
  day: v.pipe(v.string(A_DAY), v.transform(Day.fromText), v.number(A_DAY)),
  tells: listOf(v.picklist(Visitor.words, 'has to be a word of a visit'), MOST_WORDS_OF_A_VISIT),
})

const logLine = fields({
  at: wholeNumber(0, Number.MAX_SAFE_INTEGER, 'has to be a moment in milliseconds'),
  level: v.picklist(['error', 'warn', 'info', 'debug'], 'has to be error, warn, info or debug'),
  from: shortText,
  line: v.string('has to be text'),
})

const A_ROW = wholeNumber(1, 10_000_000, 'has to be the number of a row')

const code = v.pipe(
  fields({
    file: shortText,
    line: A_ROW,
    first: A_ROW,
    rows: v.pipe(
      listOf(
        v.pipe(v.string('has to be text'), v.maxLength(500, 'has to be 500 characters or less')),
        7,
      ),
      v.minLength(1, 'has to be there'),
    ),
  }),
  v.check(
    ({ line, first, rows }) => line >= first && line < first + rows.length,
    'has to have its line among its rows',
  ),
)

const batch = fields({
  of: shortText,
  number: wholeNumber(1, Number.MAX_SAFE_INTEGER, 'has to be a whole number of 1 or more'),
})

/** A field of another place, which counts its users in another way. */
const onlyFrom = (place: Place) => v.exactOptional(v.never(`is told by a ${place} only`))

const nothing = <Of>() =>
  v.custom<Of[]>(
    (told) => Array.isArray(told) && told.length === 0,
    'has to go to a Reflex at home',
  )

const A_SPOT = 'has to be a spot such as assets/main.js:1:20480'

const spotsBy = (read: (text: string) => PackedSpot | null) =>
  listOf(
    v.pipe(
      v.string(A_SPOT),
      v.transform(read),
      v.custom<PackedSpot>((spot) => spot !== null, A_SPOT),
    ),
    MOST_SPOTS,
  )

const spots = spotsBy(PackedSpot.read)

const times = wholeNumber(1, MOST_OF_A_SERVER, 'has to be a whole number from 1 to 10,000')

/** What an error tells only when a browser met it. */
const ofBrowser = {
  page: v.exactOptional(shortText),
  at: v.exactOptional(spots),
  earlier: v.exactOptional(listOf(spots, MOST_EARLIER)),
  times: onlyFrom('server'),
}

/** The same for one that a server met. */
const ofServer = {
  page: onlyFrom('browser'),
  at: v.exactOptional(spotsBy((text) => PackedSpot.read(text) ?? SourceSpot.read(text))),
  earlier: onlyFrom('browser'),
  times: v.exactOptional(times),
}

const ofMachine = {
  page: onlyFrom('browser'),
  at: v.exactOptional(v.never('is told by a browser or a server only')),
  earlier: onlyFrom('browser'),
  times: onlyFrom('server'),
}

const ON = 'has to be platforms, each with its version or null'

const errorWith = <More extends v.ObjectEntries>(more: More) =>
  fields({
    step: shortText,
    words: v.exactOptional(shortText),
    on: v.optional(v.record(v.pipe(v.string(ON), shortText), v.nullable(versionName(ON)), ON), {}),
    ...more,
  })

const event = v.custom<SentEvent>(Array.isArray, 'has to be an event, as a list of its words')

const timedEvent = v.lazy((sent) => (Array.isArray(sent) ? event : fields({ event, times })))

/** Whether each word is on a list of the project is asked later: what is on none is left out alone. */
const messageIn = (atHome: boolean) => {
  const fromAnywhere = {
    version: versionName('has to be a number like 1.0.4, or a commit'),
    by: v.picklist(
      ['person', 'pipeline', 'agent', 'test'],
      'has to be person, pipeline, agent or test',
    ),
    events: v.optional(listOf(event, MOST), []),
    errors: v.optional(listOf(errorWith(ofMachine), MOST), []),
    logs: v.optional(atHome ? listOf(logLine, MOST_LINES) : nothing<LogLine>(), []),
    code: v.optional(atHome ? listOf(code, MOST_CODE) : nothing<CodeTold>(), []),
    batch: v.exactOptional(atHome ? batch : v.never('has to go to a Reflex at home')),
  }
  const repository = fields({
    number: sharedNumber,
    way: shortText,
    folders: v.optional(listOf(sharedNumber, MOST), []),
  })

  return v.variant(
    'place',
    [
      fields({
        place: v.literal('machine'),
        ...fromAnywhere,
        runs: oneRun,
        repository: v.exactOptional(repository),
        visitor: onlyFrom('browser'),
      }),
      fields({
        place: v.literal('browser'),
        ...fromAnywhere,
        errors: v.optional(listOf(errorWith(ofBrowser), MOST), []),
        runs: oneRun,
        visitor: v.exactOptional(visitor),
        repository: onlyFrom('machine'),
      }),
      fields({
        place: v.literal('server'),
        ...fromAnywhere,
        events: v.optional(listOf(timedEvent, MOST), []),
        errors: v.optional(listOf(errorWith(ofServer), MOST), []),
        runs: v.optional(
          wholeNumber(0, MOST_OF_A_SERVER, 'has to be a whole number from 0 to 10,000'),
          0,
        ),
        repository: onlyFrom('machine'),
        visitor: onlyFrom('browser'),
      }),
    ],
    ({ path }) =>
      path === undefined ? 'has to be an object' : 'has to be machine, browser or server',
  )
}

/** What a message tells of another time than it may, for that takes the clock of Reflex. */
const wrongMoment = (message: Message<SentEvent>, now: Date): string | null => {
  const { place } = message
  const daysAgo = place === 'browser' && message.visitor ? Day.of(now) - message.visitor.day : 0
  return daysAgo < 0 || daysAgo > 1 ? `visitor.day ${A_DAY}` : null
}

/** The fields of a message, which are all that a refusal names: any other name is a stranger's. */
const OURS: ReadonlySet<unknown> = new Set(
  `place version by runs events errors event times step words on page at earlier repository number way folders
  visitor day tells logs at level from line batch of code file first rows`.split(/\s+/),
)

export const Message = {
  /** Reads what a project sends, and takes what its vocabulary has. */
  reader: (vocabulary: Vocabulary, { atHome }: { readonly atHome: boolean }): ReadMessage => {
    const read = Reader.ofJson(
      messageIn(atHome),
      (field) => typeof field === 'number' || OURS.has(field),
    )

    const known = LeftOut.by(vocabulary)

    return (text, now) => {
      const reading = read(text)
      if ('refused' in reading) return reading

      const wrong = wrongMoment(reading.read, now)
      return wrong === null ? known(reading.read) : { refused: wrong }
    }
  },
} as const
