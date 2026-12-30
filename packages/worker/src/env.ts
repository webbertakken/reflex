import type { Namespace } from 'cloudflare:workers'
import type { Accounts } from './accounts.ts'
import type { Project } from './project.ts'
import type { DrawsPages } from './same-code.ts'

/** What a Reflex is told when it starts, and the objects that it keeps. */
export type Env = {
  /** `yes` on somebody's own machine, or `with keys`: docs/specs/003-system-architecture/architecture.md. */
  readonly AT_HOME?: string
  /** For how many days log lines are kept, and in how many gigabytes. */
  readonly REFLEX_LINES_DAYS?: string | undefined
  readonly REFLEX_LINES_GB?: string | undefined
  /** What whoever runs a hosted Reflex shows. It is a secret, and never in a file of the repository. */
  readonly REFLEX_KEY?: string
  /** The app at GitHub by which people sign in, and who may open an account, by their numbers there. */
  readonly REFLEX_GITHUB_ID?: string | undefined
  readonly REFLEX_GITHUB_SECRET?: string | undefined
  readonly REFLEX_PEOPLE?: string | undefined
  /** `yes` where everybody may open one. */
  readonly REFLEX_OPEN?: string | undefined
  /** The origins of the software that may show a page in a frame, with a space between them. */
  readonly REFLEX_FRAMED_BY?: string
  /** Where people reach this Reflex. */
  readonly REFLEX_ADDRESS?: string | undefined
  readonly PROJECT: Namespace<Project & DrawsPages>
  readonly ACCOUNTS: Namespace<Accounts & DrawsPages>
}
