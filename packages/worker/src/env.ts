import type { Namespace } from 'cloudflare:workers'
import type { Project } from './project.ts'
import type { Projects } from './projects.ts'
import type { SignedIn } from './signed-in.ts'

/** What a Reflex is told when it starts, and the objects that it keeps. */
export type Env = {
  /** `yes` on somebody's own machine: docs/specs/003-system-architecture/architecture.md. */
  readonly AT_HOME?: string
  /** What the makers show to a hosted Reflex. It is a secret, and never in a file of the repository. */
  readonly REFLEX_KEY?: string
  /** The app at GitHub by which people sign in, and who is let in, by their numbers there. */
  readonly REFLEX_GITHUB_ID?: string | undefined
  readonly REFLEX_GITHUB_SECRET?: string | undefined
  readonly REFLEX_PEOPLE?: string | undefined
  /** What a site shows that passes the messages of its visitors on. */
  readonly REFLEX_SITE_KEY?: string
  /** The origins of the software that may show a page in a frame, with a space between them. */
  readonly REFLEX_FRAMED_BY?: string
  /** The address that is told of each new task, and what that is signed with. */
  readonly REFLEX_WEBHOOK?: string | undefined
  readonly REFLEX_WEBHOOK_SECRET?: string | undefined
  /** Where people reach this Reflex. */
  readonly REFLEX_ADDRESS?: string | undefined
  readonly PROJECT: Namespace<Project>
  readonly PROJECTS: Namespace<Projects>
  readonly SIGNED_IN: Namespace<SignedIn>
}
