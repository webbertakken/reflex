import type { DayAsked, DayWhole, NoteKept } from '@reflex/ledger'
import type { NoteKind } from '@reflex/notes'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { capital } from './handover.ts'
import { NoteTold } from './note-told.ts'
import { ProblemName } from './problem-name.ts'
import type { Mark } from './thing.ts'
import { say, Wording } from './wording.ts'

const DAY = 86_400_000

/** So many days stand above each other's columns. */
const DAYS = 14

/** So many projects stand open, and so many notes of each, until all of them find room. */
const OPEN_PROJECTS = 3
const OPEN_NOTES = 5
const ALL_FIT = 15

/** What is worth keeping, in the order in which it stands. */
const WORTH_KEEPING = [
  ['lesson', 'Learned'],
  ['idea', 'Ideas'],
  ['left', 'Left undone'],
  ['said', 'Said by people'],
] as const satisfies readonly (readonly [NoteKind, string])[]

/** The two ways to read a day. */
export type DaybookView = 'read' | 'kept'

/** What somebody asks of a daybook. */
export type DaybookAsked = {
  /** Of one project, or of all of them. */
  readonly project: string | null
  /** As in `2026-12-31`. */
  readonly date: string
  readonly view: DaybookView
  /** The address of the note that stands open, as in `harbour/12`. */
  readonly note: string | null
}

/** What a project has of that day, or null when it did not answer. */
export type DayOfProject = { readonly project: string; readonly day: DayWhole | null }

/** A day among those above the page. */
export type DayOfBook = {
  readonly name: string
  readonly number: string
  readonly notes: string
  /** How much was written beside the fullest of them, from 0 to 1. */
  readonly share: number
  readonly isIt: boolean
  readonly to: string
}

/** A repair that came out on that day. */
export type RepairOfDay = {
  readonly project: string
  readonly number: number
  readonly mark: Mark
  /** What it is called by its note, or else by its problem. */
  readonly title: string
  readonly to: string
  readonly at: number
  readonly stands: string
}

export type NotesOfProject = {
  readonly project: string
  readonly all: number
  readonly open: readonly NoteTold[]
  /** Behind a press. */
  readonly more: readonly NoteTold[]
}

/** A day of the daybook: docs/specs/017-daybook/daybook.md, "The page of a day". */
export type DaybookPage = {
  readonly project: string | null
  readonly date: string
  readonly view: DaybookView
  readonly says: Wording
  readonly below: Wording
  readonly days: readonly DayOfBook[]
  /** The days before all of those. */
  readonly earlier: string
  readonly views: Readonly<Record<DaybookView, string>>
  readonly repairs: readonly RepairOfDay[]
  readonly projects: readonly NotesOfProject[]
  /** How many of the projects stand there at once. */
  readonly openProjects: number
  /** The note that stands open, those beside it, and the repairs that it tells of. */
  readonly chosen: {
    readonly note: NoteTold
    readonly before: NoteTold | null
    readonly after: NoteTold | null
    readonly repairs: readonly RepairOfDay[]
  } | null
  readonly kept: readonly { readonly name: string; readonly notes: readonly NoteTold[] }[]
  /** Whether somebody can write here, which is on the running day of one project. */
  readonly mayWrite: boolean
  /** One for each project that did not answer. */
  readonly silent: readonly string[]
}

const onDate = (date: string, by: number): string =>
  new Date(Date.parse(date) + by * DAY).toISOString().slice(0, 10)

/** The days that stand there, the last of which is today, or some after the one that is read. */
const datesAround = (date: string, clock: Clock): readonly string[] => {
  const today = clock.date(clock.now)
  const isLately = date > onDate(today, -DAYS)
  const ends = isLately ? today : onDate(date, DAYS / 2)
  return Array.from({ length: DAYS }, (_, nth) => onDate(ends, nth + 1 - DAYS))
}

const listOf = (project: string | null): string =>
  project === null ? '/_/days' : `/${project}/days`

const whenIs = (date: string, clock: Clock): string => {
  const days = (Date.parse(clock.date(clock.now)) - Date.parse(date)) / DAY
  if (days === 0) return 'today'
  return days === 1 ? 'yesterday' : `on ${clock.day(clock.begins(date))}`
}

const aboutRepairs = (repairs: readonly RepairOfDay[]): string => {
  const of = (mark: Mark) => repairs.filter((one) => one.mark === mark).length
  const [proven, failed] = [of('proven'), of('failed')]
  return [
    ...(proven > 0
      ? [`${capital(Count.inWords(proven))} ${proven === 1 ? 'is' : 'are'} proven by now.`]
      : []),
    ...(failed > 0 ? [`${capital(Count.inWords(failed))} did not hold.`] : []),
  ].join(' ')
}

const headOf = (
  repairs: readonly RepairOfDay[],
  notes: number,
  within: number,
  { project, date }: DaybookAsked,
  clock: Clock,
): Pick<DaybookPage, 'says' | 'below'> => {
  const when = whenIs(date, clock)
  const were = notes === 1 ? 'was' : 'were'
  const where = project === null ? ` on ${Count.ofInWords(within, 'project')}` : ''
  if (repairs.length > 0) {
    const written =
      notes === 0 ? 'Nobody wrote about it.' : `${Count.of(notes, 'note')} ${were} written${where}.`
    return {
      says: say`${capital(Count.ofInWords(repairs.length, 'repair'))} came out ${when}.`,
      below: say`${[aboutRepairs(repairs), written].filter(Boolean).join(' ')}`,
    }
  }
  if (notes === 0)
    return { says: say`Nothing was written ${when}.`, below: say`No repair came out either.` }
  return {
    says: say`${capital(Count.ofInWords(notes, 'note'))} ${were} written ${when}${where}.`,
    below: say`No repair came out.`,
  }
}

const MARKS = { proven: 'proven', failed: 'failed', said: 'said' } as const

const repairsIn = (
  { project, day }: { readonly project: string; readonly day: DayWhole },
  notes: readonly NoteKept[],
  told: (note: NoteKept) => NoteTold,
  clock: Clock,
): readonly RepairOfDay[] =>
  day.repairs.map(({ problem, at, stands }) => {
    const its = notes.find(({ about }) => about.includes(String(problem.number)))
    return {
      project,
      number: problem.number,
      at,
      mark: MARKS[stands],
      title:
        its === undefined
          ? Wording.text(ProblemName.of(problem)).replace(/\.$/, '')
          : told(its).title,
      to: its === undefined ? `/${project}/${problem.number}` : told(its).to,
      stands:
        stands === 'proven'
          ? 'proven'
          : stands === 'failed'
            ? 'did not hold'
            : `out at ${clock.time(at)}`,
    }
  })

export const DaybookPage = {
  /** What each ledger is asked for, or null for a day that is none or did not come yet. */
  days: (date: string, clock: Clock): DayAsked | null => {
    const isDay = /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date))
    if (!isDay || onDate(date, 0) !== date || date > clock.date(clock.now)) return null
    const dates = datesAround(date, clock)
    return {
      begins: [...dates, onDate(String(dates.at(-1)), 1)].map(clock.begins),
      nth: dates.indexOf(date),
    }
  },

  /** The last day of the fortnight until today on which anybody wrote, by what each ledger says of today. */
  lastWritten: (answers: readonly (DayWhole | null)[], clock: Clock): string | null =>
    datesAround(clock.date(clock.now), clock).findLast((_, nth) =>
      answers.some((day) => Number(day?.each[nth]) > 0),
    ) ?? null,

  of: (asked: DaybookAsked, answers: readonly DayOfProject[], clock: Clock): DaybookPage => {
    const { project, date, view } = asked
    const list = listOf(project)
    const told = answers.flatMap(({ project: its, day }) =>
      day === null ? [] : [{ project: its, day }],
    )
    const within = told
      .filter(({ day }) => day.notes.length > 0)
      .toSorted((one, other) => other.day.notes.length - one.day.notes.length)
      .map(({ project: its, day }) => ({
        project: its,
        notes: day.notes.map((note) => ({
          kind: note.kind,
          at: note.at,
          told: NoteTold.of(its, note, clock, list),
        })),
      }))
    const inOrder = within.flatMap(({ notes }) => notes.map((one) => one.told))
    const repairs = told
      .flatMap((one) =>
        repairsIn(one, one.day.notes, (note) => NoteTold.of(one.project, note, clock, list), clock),
      )
      .toSorted((one, other) => other.at - one.at)

    const dates = datesAround(date, clock)
    const each = dates.map((_, nth) =>
      told.reduce((sum, { day }) => sum + Number(day.each[nth]), 0),
    )
    const fullest = Math.max(1, ...each)
    const openAt = inOrder.findIndex((one) => `${one.project}/${one.key}` === asked.note)
    const nth = Math.max(0, openAt)
    const chosen = inOrder[nth]
    const isShort = inOrder.length <= ALL_FIT
    return {
      project,
      date,
      view,
      ...headOf(repairs, inOrder.length, within.length, asked, clock),
      days: dates.map((one, at) => ({
        name: clock.day(clock.begins(one)),
        number: String(Number(one.slice(-2))),
        notes: Count.of(Number(each[at]), 'note'),
        share: Number(each[at]) / fullest,
        isIt: one === date,
        to: `${list}/${one}${view === 'kept' ? '?view=kept' : ''}`,
      })),
      earlier: `${list}/${onDate(String(dates[0]), -1)}`,
      views: { read: `${list}/${date}`, kept: `${list}/${date}?view=kept` },
      repairs,
      projects: within.map(({ project: its, notes }) => {
        const all = notes.map((one) => one.told)
        const open = isShort ? all.length : OPEN_NOTES
        return { project: its, all: all.length, open: all.slice(0, open), more: all.slice(open) }
      }),
      openProjects: isShort ? within.length : OPEN_PROJECTS,
      chosen:
        chosen === undefined
          ? null
          : {
              note: chosen,
              before: inOrder[nth - 1] ?? null,
              after: inOrder[nth + 1] ?? null,
              repairs: repairs.filter(
                (one) =>
                  one.project === chosen.project &&
                  chosen.about.some(({ name }) => name === `problem ${one.number}`),
              ),
            },
      kept: WORTH_KEEPING.map(([kind, name]) => ({
        name,
        notes: within
          .flatMap(({ notes }) => notes.filter((one) => one.kind === kind))
          .toSorted((one, other) => other.at - one.at)
          .map((one) => one.told),
      })).filter(({ notes }) => notes.length > 0),
      mayWrite: project !== null && date === clock.date(clock.now),
      silent: answers.filter(({ day }) => day === null).map((one) => one.project),
    }
  },

  /** The same as an agent reads it, with every note whole. */
  text: ({ says, below, repairs, projects, silent }: DaybookPage): string =>
    [
      `# ${Wording.text(says)}`,
      '',
      Wording.text(below),
      '',
      ...(repairs.length === 0
        ? []
        : [
            '## What came out',
            '',
            ...repairs.map((one) => `- ${one.project}/${one.number}, ${one.stands}: ${one.title}`),
            '',
          ]),
      ...(projects.length === 0 ? [] : [NoteTold.warning, '']),
      ...projects.flatMap(({ project, all, open, more }) => [
        `## ${project}, ${Count.of(all, 'note')}`,
        '',
        ...[...open, ...more].flatMap(NoteTold.text),
      ]),
      ...silent.map((project) => `${project} did not answer.`),
    ].join('\n'),
} as const
