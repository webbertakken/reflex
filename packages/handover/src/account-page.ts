import { KeyUses, type AccountWhole, type KeyKept, type KeyOf, type KeyUse } from '@reflex/accounts'
import type { Uses } from '@reflex/ledger'
import { Beginning } from './beginning.ts'
import { Begins } from './begins.ts'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { Handover } from './handover.ts'
import { MessagesOfMonth } from './messages-of-month.ts'
import { say, type Wording } from './wording.ts'

/** The parts of the page in which somebody can do something. */
export type AccountPart = 'keys' | 'people' | 'listener' | 'ending'

/** What came of what somebody did there: why nothing changed, or what they have to know, with a secret or none. */
export type CameOf = { readonly at: AccountPart } & (
  | { readonly refused: string }
  | {
      readonly says: Wording
      readonly secret: string | null
      /** Which key it is that is shown, if it is one. */
      readonly of?: KeyOf
    }
)

/** What a project of the account uses, or null when it did not answer. */
export type UsesOf = { readonly project: string; readonly uses: Uses | null }

/** Where a key was used, or null for the list of all tasks, and when. */
export type KeyUsed = { readonly project: string | null; readonly says: Wording }

/** One way to replace a key, with what comes of it. */
export type Replacing = {
  readonly does: 'replace a leaked key' | 'key'
  /** When somebody takes this one. */
  readonly when: string
  readonly brings: string
  readonly button: string
}

export type KeyShown = {
  readonly of: KeyOf
  readonly name: string
  /** What is done with it, and where it goes. */
  readonly may: string
  readonly goesTo: string
  readonly says: Wording
  /** That there is one, so that a new one takes its place. */
  readonly isThere: boolean
  readonly uses: readonly KeyUsed[]
  /** The one for a key that somebody else has stands first. */
  readonly replacing: readonly Replacing[]
  /** Those before it that still open. */
  readonly older: {
    readonly says: Wording
    /** What has to get the new one before the old one ends. */
    readonly still: readonly KeyUsed[]
    /** What has it already. */
    readonly moved: readonly KeyUsed[]
  } | null
  /** The moment of the last one, or 0, so that a form that is sent twice makes one key. */
  readonly after: number
}

export type ProjectOfAccount = {
  readonly project: string
  /** How much of its messages of this month it told, from 0 to 1, or null when it did not answer. */
  readonly share: number | null
  /** As in `2 %`. */
  readonly percent: string
  readonly says: Wording
  /** That it told nearly all messages that it may, or null for as long as there is room. */
  readonly follows: Wording | null
}

/** An account as whoever is in it sees it: docs/specs/014-accounts/accounts.md, "Its page". */
export type AccountPage = {
  readonly account: string
  readonly says: Wording
  readonly below: Wording
  /** As in `December`, the month of which the messages are told. */
  readonly month: string
  /** How many messages each project may send, and what becomes of the rest. */
  readonly bound: Wording
  /** The fullest first. */
  readonly projects: readonly ProjectOfAccount[]
  /** How many projects it has and may have. */
  readonly room: { readonly has: number; readonly most: number; readonly says: Wording }
  /** What it was called before, or null when it always had this name. */
  readonly before: Wording | null
  /** How the first project begins, or null once it did so long ago. */
  readonly beginning: Beginning | null
  /** How one more begins. */
  readonly next: Beginning
  readonly keys: readonly KeyShown[]
  readonly people: readonly {
    readonly number: number
    readonly name: string
    readonly says: Wording
    /** Whether it is whoever reads this. */
    readonly isReader: boolean
  }[]
  readonly expected: readonly { readonly name: string; readonly says: Wording }[]
  readonly listener: {
    readonly address: string | null
    readonly host: string | null
    readonly says: Wording
  }
  /** What somebody hands to an agent, so that agents do the tasks. */
  readonly setsUpAgents: string
  /** The projects that were ended, for as long as they can be taken back. */
  readonly ended: readonly { readonly project: string; readonly says: Wording }[]
}

const KEYS = {
  makers: {
    name: 'The key for agents and releases',
    may: 'With it your agents read everything and take tasks, and your releases say what a project counts.',
    goesTo:
      'It goes into REFLEX_KEY, where your agents run and among the secrets of your releases.',
    leaked:
      'The old one opens nothing from now on. Until they have the new one, your agents get no task, and your releases cannot say that they are out.',
  },
  sites: {
    name: 'The key for sites',
    may: 'Only a site needs it, and your agent says so then. Its server sends with it for all visitors at once. It reads nothing.',
    goesTo: 'It goes among the secrets of the server that hands on what your site sends.',
    leaked:
      'The old one counts for nothing from now on. Until your sites have the new one, fewer of their messages are taken.',
  },
} as const

const replacingOf = (leaked: string): readonly Replacing[] => [
  {
    does: 'replace a leaked key',
    when: 'Somebody else may have it',
    brings: leaked,
    button: 'Stop it and make a new one',
  },
  {
    does: 'key',
    when: 'It is lost or old',
    brings: 'The old one works for one more day, so that nothing stands still.',
    button: 'Make a new one',
  },
]

const usedOf = (account: string, uses: readonly KeyUse[], clock: Clock): readonly KeyUsed[] =>
  uses.map(({ project, at }) => ({
    project: project === null ? null : `${account}/${project}`,
    says: clock.now - at < KeyUses.within ? say`in the last hour` : say`${clock.ago(at)}`,
  }))

/** What used the old one is done once the new one was used there, and later than the old one. */
const olderOf = (account: string, kept: KeyKept, clock: Clock): KeyShown['older'] => {
  if (kept.olderUntil === null) return null
  const isMoved = ({ project, at }: KeyUse): boolean =>
    kept.uses.some((one) => one.project === project && one.at >= at)
  const those = (is: boolean): readonly KeyUsed[] =>
    usedOf(
      account,
      kept.olderUses.filter((one) => isMoved(one) === is),
      clock,
    )
  const [still, moved] = [those(false), those(true)]
  const until = say`The old one still opens, until ${clock.toCome(kept.olderUntil)}.`
  return {
    still,
    moved,
    says:
      still.length > 0
        ? say`${until} Not everything has the new one yet:`
        : moved.length > 0
          ? say`${until} All that used it have the new one, so you can close it.`
          : say`${until} Nothing used it lately.`,
  }
}

const keyOf = (account: string, of: KeyOf, kept: KeyKept | null, clock: Clock): KeyShown => {
  const { leaked, ...key } = KEYS[of]
  const uses = usedOf(account, kept?.uses ?? [], clock)
  return {
    of,
    ...key,
    says:
      kept === null
        ? say`There is none yet.`
        : say`${uses[0] === undefined ? say`Not used yet.` : say`Last used ${uses[0].says}.`} It is from ${clock.moment(kept.since)}.`,
    isThere: kept !== null,
    uses,
    replacing: replacingOf(leaked),
    older: kept && olderOf(account, kept, clock),
    after: kept?.since ?? 0,
  }
}

/** Who reads it, by their number at GitHub, or null for a program. */
type Reader = { readonly origin: string; readonly reader: number | null; readonly clock: Clock }

const DAY = 86_400_000

/** In tenths, so that somebody who reckons it from the counts beside it comes to the same. */
const percentOf = (share: number): string => {
  if (share > 0 && share < 0.01) return 'under 1 %'
  return share < 1 ? `${Math.min(99.9, Math.round(share * 1000) / 10)} %` : '100 %'
}

/** What a whole month comes to is a guess, so it is told in no tenths. */
const paceIn = (share: number): string =>
  share < 0.01 ? percentOf(share) : `about ${Math.min(100, Math.floor(share * 100))} %`

const projectOf = ({ project, uses }: UsesOf, most: number, clock: Clock): ProjectOfAccount => {
  if (uses === null) {
    return {
      project,
      share: null,
      percent: '',
      says: Handover.didNotAnswer(project),
      follows: null,
    }
  }
  const { lastMessage, messages } = uses
  const [share, last] = [messages.nearest / most, Handover.lastCame(uses, clock)]
  return {
    project,
    share: Math.min(1, share),
    percent: percentOf(share),
    says: lastMessage === null ? last : say`${MessagesOfMonth.says(messages)} ${last}`,
    follows: MessagesOfMonth.follows(messages, most),
  }
}

/** Whoever does not answer stands last. */
const fullness = ({ share }: ProjectOfAccount): number => share ?? -1

/** How fast a project uses its messages, of the days of this month in which it was there. */
type Pace = {
  readonly project: string
  /** How much of its messages a whole month takes like that. */
  readonly ofMonth: number
  /** From which moment on it is reckoned: the beginning of this month, or its own. */
  readonly from: number
  /** For how long that is known. */
  readonly over: number
  /** When it has sent all that it may. */
  readonly fullAt: number
  readonly isFull: boolean
}

const monthOf = (now: number) => {
  const today = new Date(now)
  const [year, month] = [today.getUTCFullYear(), today.getUTCMonth()]
  return { began: Date.UTC(year, month), ends: Date.UTC(year, month + 1) }
}

/** The fastest first. Less than a day says nothing of a month. */
const pacesOf = (
  told: readonly UsesOf[],
  beganAt: ReadonlyMap<string, number>,
  most: number,
  clock: Clock,
): readonly Pace[] => {
  const { began, ends } = monthOf(clock.now)
  return told
    .flatMap(({ project, uses }) => {
      const from = Math.max(began, beganAt.get(project) ?? began)
      const [over, nearest] = [clock.now - from, uses?.messages.nearest ?? 0]
      if (over < DAY || nearest === 0) return []
      return {
        project,
        from,
        over,
        ofMonth: ((nearest / most) * (ends - began)) / over,
        fullAt: from + (over * most) / nearest,
        isFull: nearest >= most,
      }
    })
    .toSorted((one, other) => other.ofMonth - one.ofMonth)
}

/** Which one has sent all that it may before the month is over, if it goes on like that, or null. */
const fullFirst = (paces: readonly Pace[], clock: Clock): Pace | null => {
  const { ends } = monthOf(clock.now)
  const [first] = paces
    .filter(({ over, fullAt, isFull }) => !isFull && over >= 3 * DAY && fullAt < ends)
    .toSorted((one, other) => one.fullAt - other.fullAt)
  return first ?? null
}

/** Of which days a pace is, as in `At its pace since the month began`. */
const paceOf = ({ from }: Pace, clock: Clock): string =>
  from === monthOf(clock.now).began
    ? 'At its pace since the month began'
    : `At its pace since it began on ${clock.day(from)}`

/** What the share of today comes to in a whole month, for a project may have begun late in this one. */
const ofWholeMonth = (paces: readonly Pace[], fullest: string, clock: Clock): Wording => {
  const [fastest] = paces
  if (fastest === undefined) return []
  const { project, ofMonth } = fastest
  const name = { is: 'name', text: project } as const
  const its = project === fullest ? say` ` : say` ${name} is the fastest. `
  const percent = paceIn(ofMonth)
  return ofMonth >= 1
    ? say`${its}${paceOf(fastest, clock)} it sends more than it may in a whole month.`
    : say`${its}${paceOf(fastest, clock)} it uses ${percent} in a whole month.`
}

/** Whether anything of it runs out, which is what somebody comes to see. */
const headOf = (
  account: string,
  [fullest, ...others]: readonly [ProjectOfAccount, ...ProjectOfAccount[]],
  paces: readonly Pace[],
  { month, clock }: { readonly month: string; readonly clock: Clock },
): Pick<AccountPage, 'says' | 'below'> => {
  const last = say`Reflex costs nothing.`
  const name = { is: 'name', text: fullest.project } as const
  const full = fullFirst(paces, clock)
  if (fullest.share === 1) {
    return {
      says: say`${name} sent all that it may in ${month}.`,
      below: say`The rest is refused until the next month begins. ${last}`,
    }
  }
  if (full !== null) {
    const its = { is: 'name', text: full.project } as const
    return {
      says: say`${its} may run out of messages.`,
      below: say`${paceOf(full, clock)} it has sent all that it may ${clock.toCome(full.fullAt)}. Then the rest is refused until the next month begins.`,
    }
  }
  const pace = ofWholeMonth(paces, fullest.project, clock)
  return {
    says:
      others.length === 0
        ? say`${name} has messages left.`
        : say`${others.length === 1 ? 'Both projects' : `All ${Count.ofInWords(others.length + 1, 'project')}`} of ${account} have messages left.`,
    below:
      others.length === 0
        ? say`It used ${fullest.percent} of its messages for ${month}.${pace} ${last}`
        : say`The fullest is ${name}. It used ${fullest.percent} of its messages for ${month}.${pace} ${last}`,
  }
}

const MONTH = new Intl.DateTimeFormat('en-GB', { month: 'long', timeZone: 'UTC' })

export const AccountPage = {
  of: (
    { name: account, formerly, people, expected, keys, listener, most, projects }: AccountWhole,
    told: readonly UsesOf[],
    { origin, reader, clock }: Reader,
  ): AccountPage => {
    const month = MONTH.format(clock.now)
    const shown = told
      .map((one) => projectOf(one, most.messages, clock))
      .toSorted((one, other) => fullness(other) - fullness(one))
    const hasAgents =
      listener !== null || (keys.makers?.uses ?? []).some(({ project }) => project === null)
    const known = { origin, account, clock }
    // Once for all projects, so it is a step of the first one alone.
    const isFirst = told.length === 0
    const next = Beginning.next({ ...known, ...(isFirst && { hasAgents }) }, keys.makers !== null)
    const beganAt = new Map(projects.map(({ name, since }) => [`${account}/${name}`, since]))
    const began = told.map(({ project, uses }) => ({
      project,
      since: beganAt.get(project) ?? 0,
      hasTold: uses && uses.lastMessage !== null,
      onlyChecked: uses?.onlyChecked,
    }))
    const top = (): Pick<AccountPage, 'says' | 'below' | 'beginning'> => {
      const [fullest, ...others] = shown
      if (fullest === undefined) return { says: next.says, below: next.below, beginning: next }

      const beginning = Beginning.first({ ...known, hasAgents }, began)
      const paces = pacesOf(told, beganAt, most.messages, clock)
      const { says, below } =
        beginning ?? headOf(account, [fullest, ...others], paces, { month, clock })
      return { says, below, beginning }
    }
    return {
      account,
      ...top(),
      next,
      month,
      bound: say`Each project may send ${Count.of(most.messages, 'message')} a month. From ${MessagesOfMonth.near} on Reflex warns you on its first page. After the last one new messages are refused until the next month begins, and your project runs on as before. Nothing is ever billed.`,
      projects: shown,
      room: {
        has: told.length,
        most: most.projects,
        says: say`${Count.inDigits(told.length)} of ${Count.of(most.projects, 'project')}.`,
      },
      before:
        formerly.length === 0
          ? null
          : say`${account} was called ${formerly.join(', and before that ')}. Links and messages to that name still arrive here.`,
      keys: [
        keyOf(account, 'makers', keys.makers, clock),
        keyOf(account, 'sites', keys.sites, clock),
      ],
      people: people.map(({ number, name, since }) => {
        const isReader = number === reader
        return {
          number,
          name,
          isReader,
          says: isReader
            ? say`You, since ${clock.moment(since)}.`
            : say`Since ${clock.moment(since)}.`,
        }
      }),
      expected: expected.map(({ name, until }) => ({
        name,
        says: say`Not here yet. They get in by signing in, until ${clock.toCome(until)}.`,
      })),
      listener: {
        address: listener,
        host: listener === null ? null : new URL(listener).host,
        says:
          listener === null
            ? say`A task is a repair, or a question about what happened. It waits until an agent looks.`
            : say`Each new task is sent here at once, and that starts an agent. Without it a task waits until an agent looks.`,
      },
      setsUpAgents: Begins.tasks(origin, account),
      ended: projects.flatMap(({ name, gone }) =>
        gone === null
          ? []
          : {
              project: `${account}/${name}`,
              says: say`Deleted, and gone for good ${clock.toCome(gone)}.`,
            },
      ),
    }
  },
} as const
