import { Choice, type Decided, type DecidedOfReport } from '@reflex/handover'
import type { Done, Kept, Refused } from '@reflex/ledger'
import { fields, Reader, shortText, wholeNumber, type Reading } from '@reflex/reading'
import { goesWith, Report } from '@reflex/reports'
import * as v from 'valibot'

const CHOICE = 'has to be 0, 1 or 2, or nothing to take it back'

const choosing = fields({
  does: v.literal('choose'),
  choice: v.pipe(
    v.string(CHOICE),
    v.transform((nth) => (nth === '' ? null : Number(nth))),
    v.nullable(wholeNumber(0, 2, CHOICE)),
  ),
})

const aboutProblem = Reader.by(
  v.variant(
    'does',
    [fields({ does: v.picklist(['repair', 'only count', 'close', 'undo']) }), choosing],
    'has to be repair, only count, close, undo or choose',
  ),
  () => true,
)

const aboutFact = Reader.by(
  v.variant(
    'does',
    [fields({ does: v.picklist(['why', 'leave', 'undo']) }), choosing],
    'has to be why, leave, undo or choose',
  ),
  () => true,
)

const aboutMeasurement = Reader.by(
  v.variant(
    'does',
    [fields({ does: v.picklist(['budget', 'repair', 'why', 'later', 'undo']) }), choosing],
    'has to be budget, repair, why, later, undo or choose',
  ),
  () => true,
)

const aboutFault = Reader.by(
  v.variant(
    'does',
    [
      fields({
        does: v.picklist(['resolve', 'unresolve', 'ignore', 'unignore', 'investigate', 'undo']),
      }),
      choosing,
    ],
    'has to be resolve, unresolve, ignore, unignore, investigate, undo or choose',
  ),
  () => true,
)

const WORDS = 'has to be what its reporter reads'
const POINTS = 'has to be 1, 2 or 3'

/** A form ends its lines as a letter of old does. */
const wordsToReporter = v.pipe(
  v.string(WORDS),
  v.transform((words) => words.replaceAll('\r\n', '\n')),
)

/** What a person tells whoever reported it. How much of it is fit for them the task knows. */
const answering = fields({
  does: v.literal('answer'),
  words: wordsToReporter,
  version: v.pipe(v.string('has to be the version that has it'), v.trim()),
  points: v.pipe(
    v.optional(v.string(POINTS), '1'),
    v.transform(Number),
    wholeNumber(1, Report.mostPoints, POINTS),
  ),
})

const aboutReport = Reader.by(
  v.variant(
    'does',
    [
      fields({ does: v.picklist(['repair', 'leave', 'undo']) }),
      answering,
      v.pipe(
        // The same form as for an answer sends it, with a version that nobody meant.
        fields({
          does: v.literal('decline'),
          words: wordsToReporter,
          version: v.exactOptional(v.string()),
          points: v.exactOptional(v.string()),
        }),
        v.transform(({ words }) => ({ does: 'answer' as const, words, version: null })),
      ),
      v.pipe(
        fields({
          does: v.literal('join'),
          to: goesWith,
          // A box that nobody ticked is not in a form.
          new: v.exactOptional(v.string()),
        }),
        v.transform(({ does, to, new: ticked }) => ({ does, to, isNew: ticked !== undefined })),
      ),
      choosing,
    ],
    'has to be repair, answer, decline, join, leave, undo or choose',
  ),
  () => true,
)

const aboutTrust = Reader.by(
  fields({ does: v.picklist(['yes', 'no', 'undo'], 'has to be yes, no or undo'), kind: shortText }),
  () => true,
)

const aboutAutofix = Reader.by(
  fields({ does: v.picklist(['on', 'off'], 'has to be on or off') }),
  () => true,
)

const withAbout = <const About, Told>(
  about: About,
  reading: Reading<Told>,
): Reading<Told & { readonly about: About }> =>
  'refused' in reading ? reading : { read: { about, ...reading.read } }

const NO_FAULT = { refused: 'there is no fault with this number' }

const NOTHING_TO_LEAVE = { refused: 'only what happens can be left as it is' }

const TAKE_BACK = { does: 'take back' } as const

const chosenIn = ({ choice }: { readonly choice: number | null }) =>
  ({ does: 'choose', choice }) as const

const doneBy = (outcome: object | Refused): Done | Refused =>
  'refused' in outcome ? outcome : { done: true }

const aboutTheReport = (
  reports: Kept['reports'],
  { about: { report }, ...decided }: DecidedOfReport,
  now: number,
): Done | Refused => {
  if (decided.does === 'choose')
    return doneBy(reports.act(report, { act: chosenIn(decided), picture: null }, now))
  if (decided.does === 'join') return reports.join(report, decided, now)
  if (decided.does !== 'answer') return reports.decide(report, decided.does, now)
  const { does: _, ...said } = decided
  return reports.answer(report, said, now)
}

/** What a person decided, as a form or a program tells it: docs/specs/008-tasks/tasks.md. */
export const Decision = {
  /** Whether that is something without a page of its own. */
  isSetting: (about: unknown): about is 'trust' | 'autofix' =>
    about === 'trust' || about === 'autofix',

  /** As the log calls it. */
  named: ({ about, does }: Decided): string => (about === 'autofix' ? `autofix ${does}` : does),

  read: (about: Decided['about'], form: string): Reading<Decided> => {
    const told = Object.fromEntries(new URLSearchParams(form))
    if (about === 'trust') return withAbout(about, aboutTrust(told))
    if (about === 'autofix') return withAbout(about, aboutAutofix(told))
    if (typeof about === 'object' && 'fault' in about) return withAbout(about, aboutFault(told))
    if (typeof about === 'object' && 'measurement' in about) {
      return withAbout(about, aboutMeasurement(told))
    }
    if (typeof about === 'object' && 'report' in about) return withAbout(about, aboutReport(told))
    return typeof about === 'number'
      ? withAbout(about, aboutProblem(told))
      : withAbout(about, aboutFact(told))
  },

  /** Does what was decided in the ledger of its project, or says why not. */
  carryOut: (
    kept: Pick<
      Kept,
      | 'decide'
      | 'decideMeasured'
      | 'act'
      | 'trust'
      | 'turnAutofix'
      | 'askWhy'
      | 'actOnWhy'
      | 'investigate'
      | 'leave'
      | 'askAgain'
      | 'logs'
      | 'reports'
    >,
    decided: Decided,
    now: number,
  ): Done | Refused => {
    if (decided.about === 'trust') return kept.trust(decided.kind, decided.does)
    if (decided.about === 'autofix') return kept.turnAutofix(decided.does, now)
    if (Choice.isOfFault(decided)) {
      const { fault } = decided.about
      const task = { fault, name: 'lines' } as const
      if (decided.does === 'investigate') return kept.investigate(fault, now)
      if (decided.does === 'undo') return doneBy(kept.actOnWhy(task, TAKE_BACK, now))
      if (decided.does === 'choose') return doneBy(kept.actOnWhy(task, chosenIn(decided), now))
      return doneBy(kept.logs.choose(fault, decided.does, now) ?? NO_FAULT)
    }
    if (Choice.isOfReport(decided)) {
      return aboutTheReport(kept.reports, decided, now)
    }
    if (Choice.isOfMeasurement(decided)) {
      const { about } = decided
      return 'choice' in decided
        ? doneBy(kept.actOnWhy(about, chosenIn(decided), now))
        : kept.decideMeasured(about.measurement, decided.does, now)
    }
    if (Choice.isAtFact(decided)) {
      const { about } = decided
      if (decided.does === 'why') return kept.askWhy(about, now)
      if (decided.does === 'leave') {
        return 'event' in about ? kept.leave(about, now) : NOTHING_TO_LEAVE
      }
      const isAsked = decided.does === 'undo' && 'event' in about && kept.askAgain(about)
      if (isAsked) return isAsked
      return doneBy(kept.actOnWhy(about, 'choice' in decided ? chosenIn(decided) : TAKE_BACK, now))
    }
    if (decided.does !== 'choose') return kept.decide(decided.about, decided.does, now)

    return doneBy(kept.act(decided.about, chosenIn(decided), now))
  },
} as const
