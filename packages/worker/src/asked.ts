import type { AccountSeen } from '@reflex/accounts'
import { Address, type Reached } from './address.ts'
import type { ProjectInside } from './project-inside.ts'
import type { Maker } from './way-in.ts'

/** What came to the door, and who asks it: null is a stranger. */
export type Asked = {
  readonly request: Request
  readonly url: URL
  readonly maker: Maker | null
  /** The account whose sites ask, by their key. That opens nothing but what people report of them. */
  readonly site: AccountSeen | null
}

/**
 * What somebody sent, or null when it is too much. Whoever sends slowly may have been taken out since
 * they began, so who they are is asked again once all of it is here.
 */
export type SentBy = (
  asked: Asked,
  most: number,
) => Promise<Asked & { readonly words: string | null }>

/** All that whoever asks may reach. What is not in here is not there for them. */
export const reachedBy = ({ maker }: Asked): readonly Reached[] =>
  Address.reached(maker?.accounts ?? [])

/** The names of the accounts that whoever asks is in. At home there are none. */
export const accountsOf = ({ maker }: Asked): readonly string[] =>
  (maker?.accounts ?? []).map(({ name }) => name).filter((name) => name !== '')

/** Finds a project by its name, for whoever may reach it, and gives null to anybody else. */
export const reaching =
  (project: (object: string) => ProjectInside) =>
  (name: string, asked: Asked): ProjectInside | null => {
    const found = reachedBy(asked).find((one) => one.name === name)
    return found === undefined ? null : project(found.object)
  }
