import { Name, type AccountSeen } from '@reflex/accounts'

/** What an address names. At home there is no account in it, so that is empty there. */
export type Address = {
  readonly account: string
  readonly project: string | null
  /** What is asked for of the project. */
  readonly within: string | null
}

/** A project by its address, and nothing within it. */
export type OfProject = { readonly account: string; readonly project: string }

/** A project that somebody may reach: what every page and text calls it by, and the object that keeps it. */
export type Reached = {
  readonly name: string
  readonly object: string
  readonly since: number
  /** How many messages a month it takes. */
  readonly most: number
}

const PROJECT = '(?<project>[a-z][\\da-z-]{0,39})(?:/(?<within>.+))?'
const AT_HOME = new RegExp(`^/${PROJECT}$`)
const HOSTED = new RegExp(`^/(?<account>[^/]+)(?:/${PROJECT})?$`)

/** Where everything is: docs/specs/014-accounts/accounts.md, "Where it is". */
export const Address = {
  read: (path: string, atHome: boolean): Address | null => {
    const found = (atHome ? AT_HOME : HOSTED).exec(path)?.groups
    if (found === undefined) return null

    const { account = '', project = null, within = null } = found
    return atHome || Name.isOne(account) ? { account, project, within } : null
  },

  /** The same by what its account is called now, for whoever may see that it had another name. */
  ofToday: (address: Address | null, accounts: readonly AccountSeen[] = []): Address | null => {
    const its = accounts.find(({ formerly }) => address && formerly.includes(address.account))
    return address && its ? { ...address, account: its.name } : address
  },

  /** What a project is called wherever its account is not known already, such as `mona/harbour`. */
  nameOf: (account: string, project: string): string =>
    account === '' ? project : `${account}/${project}`,

  /** All projects in these accounts. */
  reached: (accounts: readonly AccountSeen[]): readonly Reached[] =>
    accounts.flatMap(({ name: account, projects, most }) =>
      projects.map(({ name, object, since }) => ({
        name: Address.nameOf(account, name),
        object,
        since,
        most: most.messages,
      })),
    ),
} as const
