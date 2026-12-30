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

export type KeyShown = {
  readonly of: KeyOf
  readonly name: string
  /** What it lets whoever has it do, and where it goes. */
  readonly may: string
  readonly goesTo: string
  readonly says: Wording
  /** That there is one, so that a new one takes its place. */
  readonly isThere: boolean
  readonly uses: readonly KeyUsed[]
  /** What happens once a new one takes its place, in the order in which it does. */
  readonly replacing: readonly Wording[]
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
    may: 'It reads everything, says what projects may tell, and takes tasks.',
    goesTo: 'It goes into REFLEX_KEY, where your agents and your releases run.',
    afterwards:
      'After that agents get no task, and a release hands over nothing, until they have the new one.',
  },
  sites: {
    name: 'The key for sites',
    may: 'It sends what the visitors of your sites meet, and reads nothing.',
    goesTo: 'It goes into REFLEX_KEY of the server that hands on what your site tells.',
    afterwards: 'After that a site counts as one without a key, of which fewer messages are taken.',
  },
} as const

const usedOf = (account: string, uses: readonly KeyUse[], clock: Clock): readonly KeyUsed[] =>
  uses.map(({ project, at }) => ({
    project: project === null ? null : `${account}/${project}`,
    says: clock.now - at < KeyUses.within ? say`in the last hour` : say`${clock.ago(at)}`,
  }))

/** As in `harbour, tram and ferry`. */
const namesOf = (used: readonly KeyUsed[]): Wording => {
  const names = used.flatMap(({ project }) => project ?? [])
  return names.flatMap((text, nth) => [
    ...(nth === 0
      ? []
      : [{ is: 'words', text: nth === names.length - 1 ? ' and ' : ', ' } as const]),
    { is: 'name', text } as const,
  ])
}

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
  const { afterwards, ...key } = KEYS[of]
  const uses = usedOf(account, kept?.uses ?? [], clock)
  const names = namesOf(uses)
  return {
    of,
    ...key,
    says:
      kept === null
        ? say`There is none yet.`
        : say`${uses[0] === undefined ? say`Not used yet.` : say`Last used ${uses[0].says}.`} It is from ${clock.moment(kept.since)}.`,
    isThere: kept !== null,
    uses,
    replacing: [
      say`The new one is shown here, this once.`,
      names.length === 0
        ? say`Put it wherever the old one is.`
        : say`Put it wherever the old one is: ${names} used it.`,
      say`The old one still opens for a day. ${afterwards}`,
    ],
    older: kept && olderOf(account, kept, clock),
    after: kept?.since ?? 0,
  }
}

/** Who reads it, by their number at GitHub, or null for a program. */
type Reader = { readonly origin: string; readonly reader: number | null; readonly clock: Clock }

const DAY = 86_400_000

const percentOf = (share: number): string =>
  share > 0 && share < 0.01 ? 'under 1 %' : `${Math.min(100, Math.floor(share * 100))} %`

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
  const [share, last] = [messages.nearest / most, Handover.lastCame(lastMessage, clock)]
  return {
    project,
    share: Math.min(1, share),
    percent: percentOf(share),
    says: lastMessage === null ? last : say`${MessagesOfMonth.says(messages, most)} ${last}`,
    follows: MessagesOfMonth.follows(messages, most),
  }
}

/** Whoever does not answer stands last. */
const fullness = ({ share }: ProjectOfAccount): number => share ?? -1

/** When a project has told all that it may, if it goes on as in this month so far, or null. */
const fullAt = (told: readonly UsesOf[], most: number, clock: Clock) => {
  const today = new Date(clock.now)
  const [year, month] = [today.getUTCFullYear(), today.getUTCMonth()]
  const [began, ends] = [Date.UTC(year, month), Date.UTC(year, month + 1)]
  if (clock.now - began < 3 * DAY) return null

  const [first] = told
    .flatMap(({ project, uses }) => {
      const nearest = uses?.messages.nearest ?? 0
      const at = began + ((clock.now - began) * most) / nearest
      return nearest < most && at < ends ? [{ project, at }] : []
    })
    .toSorted((one, other) => one.at - other.at)
  return first ?? null
}

/** Whether anything of it runs out, which is what somebody comes to see. */
const headOf = (
  account: string,
  [fullest, ...others]: readonly [ProjectOfAccount, ...ProjectOfAccount[]],
  full: ReturnType<typeof fullAt>,
  { month, clock }: { readonly month: string; readonly clock: Clock },
): Pick<AccountPage, 'says' | 'below'> => {
  const last = say`Reflex costs nothing.`
  const name = { is: 'name', text: fullest.project } as const
  if (fullest.share === 1) {
    return {
      says: say`${name} told all that it may in ${month}.`,
      below: say`The rest is refused until the next month begins. ${last}`,
    }
  }
  if (full !== null) {
    const its = { is: 'name', text: full.project } as const
    return {
      says: say`${its} may run out of messages.`,
      below: say`As it goes now, it told all that it may ${clock.toCome(full.at)}. Then the rest is refused until the next month begins.`,
    }
  }
  return {
    says:
      others.length === 0
        ? say`${name} has room.`
        : say`${others.length === 1 ? 'Both projects' : `All ${Count.ofInWords(others.length + 1, 'project')}`} of ${account} have room.`,
    below:
      others.length === 0
        ? say`It told ${fullest.percent} of the messages that it may in ${month}. ${last}`
        : say`The fullest is ${name}, with ${fullest.percent} of the messages that it may tell in ${month}. ${last}`,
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
    const known = { origin, account, hasKey: keys.makers !== null, clock }
    const next = Beginning.next(known)
    const beganAt = new Map(projects.map(({ name, since }) => [`${account}/${name}`, since]))
    const began = told.map(({ project, uses }) => ({
      project,
      since: beganAt.get(project) ?? 0,
      hasTold: uses && uses.lastMessage !== null,
    }))
    const top = (): Pick<AccountPage, 'says' | 'below' | 'beginning'> => {
      const [fullest, ...others] = shown
      const beginning = fullest === undefined ? next : Beginning.first(known, began)
      if (fullest === undefined || beginning !== null) {
        const { says, below } = beginning ?? next
        return { says, below, beginning }
      }
      const full = fullAt(told, most.messages, clock)
      return { ...headOf(account, [fullest, ...others], full, { month, clock }), beginning }
    }
    return {
      account,
      ...top(),
      next,
      month,
      projects: shown,
      room: {
        has: told.length,
        most: most.projects,
        says: say`${Count.inDigits(told.length)} of ${Count.of(most.projects, 'project')}.`,
      },
      before:
        formerly.length === 0
          ? null
          : say`It was called ${formerly.join(', and before that ')}. What is sent there still comes in here.`,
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
            ? say`Nobody is told. A task waits until an agent looks.`
            : say`It is told at once, and starts an agent.`,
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
