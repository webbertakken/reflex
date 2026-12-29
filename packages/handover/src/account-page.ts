import type { AccountWhole, KeyKept, KeyOf } from '@reflex/accounts'
import type { Uses } from '@reflex/ledger'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { capital, Handover } from './handover.ts'
import { MessagesOfMonth } from './messages-of-month.ts'
import { say, type Wording } from './wording.ts'

const STEPS = 'https://github.com/webbertakken/reflex/blob/main/docs/instructions'

/** The parts of the page in which somebody can do something. */
export type AccountPart = 'keys' | 'people' | 'listener' | 'ending'

/** What came of what somebody did there: why nothing changed, or what they have to know, with a secret or none. */
export type CameOf = { readonly at: AccountPart } & (
  | { readonly refused: string }
  | { readonly says: Wording; readonly secret: string | null }
)

/** What a project of the account uses, or null when it did not answer. */
export type UsesOf = { readonly project: string; readonly uses: Uses | null }

export type KeyShown = {
  readonly of: KeyOf
  readonly name: string
  readonly is: string
  readonly says: Wording
  /** That there is one, so that a new one takes its place. */
  readonly isThere: boolean
  readonly older: Wording | null
  /** The moment of the last one, or 0, so that a form that is sent twice makes one key. */
  readonly after: number
}

/** An account as whoever is in it sees it: docs/specs/014-accounts/accounts.md, "Its page". */
export type AccountPage = {
  readonly account: string
  readonly says: Wording
  readonly below: Wording
  readonly projects: readonly {
    readonly project: string
    readonly says: Wording
    /** That it told nearly all messages that it may, or null for as long as there is room. */
    readonly follows: Wording | null
  }[]
  /** How much it may use. */
  readonly most: Wording
  /** What somebody hands to an agent, so that a project begins to tell something. */
  readonly begins: string
  readonly keys: readonly KeyShown[]
  readonly people: readonly {
    readonly number: number
    readonly name: string
    readonly says: Wording
    /** Whether it is whoever reads this. */
    readonly isReader: boolean
  }[]
  readonly expected: readonly { readonly name: string; readonly says: Wording }[]
  readonly listener: { readonly address: string | null; readonly says: Wording }
  /** What somebody hands to an agent, so that agents do the tasks. */
  readonly setsUpAgents: string
  /** The projects that were ended, for as long as they can be taken back. */
  readonly ended: readonly { readonly project: string; readonly says: Wording }[]
}

const KEYS = {
  makers: {
    name: 'For agents and releases',
    is: 'They call it REFLEX_KEY.',
  },
  sites: {
    name: 'For sites',
    is: 'With it a site passes on all that its visitors tell, and reads nothing.',
  },
} as const

const keyOf = (of: KeyOf, kept: KeyKept | null, clock: Clock): KeyShown => ({
  of,
  ...KEYS[of],
  says: kept === null ? say`There is none yet.` : say`It is from ${clock.moment(kept.since)}.`,
  isThere: kept !== null,
  after: kept?.since ?? 0,
  older:
    kept === null || kept.olderUntil === null
      ? null
      : say`An older one still opens too, until ${clock.toCome(kept.olderUntil)}.`,
})

/** The words for an agent. No key is in them, for they end up in a transcript. */
const begin = (account: string, origin: string): string =>
  `Set up Reflex for the project in this repository, by these steps:
${STEPS}/set-up-telemetry.md

Its address at Reflex: ${origin}/${account}/<name>
That name is short and plain, such as harbour.
REFLEX_URL: ${origin}
REFLEX_KEY: the key of ${account} for agents and releases. Ask me for it once you need it, and write it in no file here.`

/** The same for whoever sets up what does the tasks. */
const setUpAgents = (account: string, origin: string): string =>
  `Set up agents that do the tasks of ${account} at Reflex, by these steps:
${STEPS}/set-up-agents.md

REFLEX_URL: ${origin}
REFLEX_KEY: the key of ${account} for agents and releases. Ask me for it once you need it, and write it in no file of a repository.`

const lastOf = (told: readonly UsesOf[]): number | null => {
  const moments = told.flatMap(({ uses }) => uses?.lastMessage ?? [])
  return moments.length === 0 ? null : Math.max(...moments)
}

/** Who reads it, by their number at GitHub, or null for a program. */
type Reader = { readonly origin: string; readonly reader: number | null; readonly clock: Clock }

const saysOf = (project: string, uses: Uses | null, clock: Clock): Wording => {
  if (uses === null) return Handover.didNotAnswer(project)
  const last = Handover.lastCame(uses.lastMessage, clock)
  return uses.lastMessage === null
    ? last
    : say`${last} ${MessagesOfMonth.says(uses.messages, clock)}`
}

export const AccountPage = {
  of: (
    { name: account, people, expected, keys, listener, most, projects }: AccountWhole,
    told: readonly UsesOf[],
    { origin, reader, clock }: Reader,
  ): AccountPage => {
    const inIt = say`${capital(Count.ofInWords(people.length, 'person'))} in it.`
    return {
      account,
      says:
        told.length === 0
          ? say`No project in ${account} yet.`
          : say`${capital(Count.ofInWords(told.length, 'project'))} in ${account}.`,
      below:
        told.length === 0
          ? say`An agent sets up the first one, with a key and a few words of yours.`
          : say`${inIt} ${Handover.lastCame(lastOf(told), clock)}`,
      projects: told.map(({ project, uses }) => ({
        project,
        says: saysOf(project, uses, clock),
        follows: uses && MessagesOfMonth.follows(uses.messages, most.messages),
      })),
      most: say`It may have ${Count.of(most.projects, 'project')}, and each may tell ${Count.of(most.messages, 'message')} a month.`,
      begins: begin(account, origin),
      keys: [keyOf('makers', keys.makers, clock), keyOf('sites', keys.sites, clock)],
      people: people.map(({ number, name, since }) => ({
        number,
        name,
        says: say`In it since ${clock.moment(since)}.`,
        isReader: number === reader,
      })),
      expected: expected.map(({ name, until }) => ({
        name,
        says: say`In it from their next sign-in, until ${clock.toCome(until)}.`,
      })),
      listener: {
        address: listener,
        says:
          listener === null
            ? say`Nobody hears of a new task, so it waits until an agent looks.`
            : say`It hears of each new task at once.`,
      },
      setsUpAgents: setUpAgents(account, origin),
      ended: projects.flatMap(({ name, gone }) =>
        gone === null
          ? []
          : {
              project: `${account}/${name}`,
              says: say`It was ended, and is gone for good ${clock.toCome(gone)}.`,
            },
      ),
    }
  },
} as const
