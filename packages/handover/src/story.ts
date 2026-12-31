import type { Did, Happening, RanWithout } from '@reflex/ledger'
import { Clock } from './clock.ts'
import { Count } from './count.ts'
import { Handover } from './handover.ts'
import { InHand } from './in-hand.ts'
import { ReportTold } from './report-told.ts'
import { say, type Part, type Wording } from './wording.ts'

/** One thing that was done about a problem or a why: docs/specs/004-interface-design/parts.md, "What was done". */
export type Done = {
  readonly at: string
  readonly says: Wording
  /** What an agent said with it, letter for letter. */
  readonly said?: string
}

const version = (text: string): Part => ({ is: 'version', text })

const nameOf = InHand.shortName

/** What was offered last before this moment, for a choice is kept as its number. */
const offeredBefore = (history: readonly Happening[], at: number): readonly string[] =>
  history
    .slice(0, at)
    .flatMap(({ did }) => (did.does === 'ask' ? [did.question.choices] : []))
    .at(-1) ?? []

/** Where nobody counted its runs, the time says how long that was. */
const ranIn = ({ runs, during }: RanWithout): string =>
  runs > 0 ? Count.of(runs, 'run') : Clock.span(during)

type EndOfReport =
  | Extract<Did, { readonly does: 'join' | 'decline' }>
  | (Extract<Did, { readonly does: 'done' }> & { readonly tell: string })

const isEndOfReport = (did: Did): did is EndOfReport => did.does === 'join' || 'tell' in did

/** How an agent ended what somebody reported. */
const ofReport = (did: EndOfReport): Wording => {
  const agent = nameOf(did.agent)
  if (did.does === 'join') return say`${agent} joined it to ${ReportTold.goesWith(did.to)}.`
  return did.does === 'decline'
    ? say`${agent} said that it will not be done.`
    : say`${agent} said that it is done in ${version(did.version)}.`
}

const saysOf = (did: Did, offered: readonly string[]): Wording => {
  if (isEndOfReport(did)) return ofReport(did)
  switch (did.does) {
    case 'put':
      return did.byItself ? Handover.byItself : Handover.byPerson
    case 'ask why':
      return say`Somebody asked why.`
    case 'take':
      return say`${nameOf(did.agent)} took it.`
    case 'ask':
      return say`${nameOf(did.agent)} asked what to do.`
    case 'choose':
      return did.choice === null
        ? say`Somebody took the choice back.`
        : say`Somebody chose "${InHand.onOneLine(String(offered[did.choice]))}".`
    case 'done':
      return say`${nameOf(did.agent)} said that it is repaired in ${version(did.version)}.`
    case 'answer':
      return say`${nameOf(did.agent)} answered.`
    case 'give back':
      return say`${nameOf(did.agent)} gave it back.`
    case 'take back':
      return say`Somebody took it off the queue.`
    case 'only count':
      return say`Somebody chose to only count it.`
    case 'close':
      return did.byItself === null
        ? say`Somebody closed it.`
        : say`Reflex closed it, for ${ranIn(did.byItself)} of newer versions went by without an error.`
    case 'come back':
      return say`An error came in spite of that, so it is open again.`
    case 'open again':
      return say`Somebody opened it again.`
    case 'prove':
      return say`The repair was found proven.`
    default:
      return say`An error came from a version that has the repair.`
  }
}

const saidIn = (did: Did): string | null => {
  if (did.does === 'ask') return did.question.words
  if (did.does === 'answer') return did.words
  if (did.does === 'done') return did.found ?? null
  return did.does === 'give back' ? did.why : null
}

export const Story = {
  /** The last one first. */
  of: (history: readonly Happening[], clock: Clock): readonly Done[] =>
    history
      .map(({ at, did }, nth) => {
        const said = saidIn(did)
        return {
          at: clock.moment(at),
          says: saysOf(did, offeredBefore(history, nth)),
          ...(said === null ? {} : { said: said.trim() }),
        }
      })
      .toReversed(),

  /** With what the story of a problem began. */
  began: (at: number, isMeasured: boolean, clock: Clock): Done => ({
    at: clock.moment(at),
    says: isMeasured ? say`It went over its budget.` : say`The first error came.`,
  }),
} as const
