import type { Noted } from '@reflex/strangers'

/** The code of an object, by a digest of it and by when it was built. */
export type Code = { readonly version: string; readonly built: number }

/** What an object answers: what it was asked for, or only which code it runs when that is another. */
export type Answered = { readonly said: unknown } | { readonly runs: Code }

type AskOfWorker = {
  /** Of the code of the objects that came with it. */
  readonly version: string
  readonly method: string
  readonly asked: readonly unknown[]
}

/** What can answer a whole request by its own code. */
export type DrawsPages = { readonly fetch: (request: Request) => Promise<Response> }

/** What an object of these is asked by, so that it does nothing for a Worker of other code. */
export type AskedByCode = DrawsPages & {
  readonly ask: (version: string, method: string, asked: readonly unknown[]) => Promise<Answered>
}

/** After a deploy the object still runs other code than the Worker, for longer than a page is waited for. */
export class StillRenewing extends Error {
  /** The object that runs it. */
  readonly object: DrawsPages

  constructor(what: string, object: DrawsPages) {
    super(what)
    this.object = object
  }
}

/** The object runs newer code already. This Worker never will, and the next request meets one that does. */
export class WorkerIsOlder extends StillRenewing {}

/** How long there is between two times that an object is asked, at most. */
const MOST_BETWEEN = 1000

type Waiting<Inside> = {
  /** Of the code of the objects that came with this Worker. */
  readonly code: Code
  /** What an object does whatever code it runs, for whoever sends it cannot wait. */
  readonly ofAnyCode: readonly (keyof Inside)[]
  /** How long it is waited for, or 0 where something else can be done at once. */
  readonly most: number
  readonly now: () => number
  readonly wait: (time: number) => Promise<void>
  readonly note: (noted: Noted) => void
}

/**
 * For some time after a deploy an object runs the code before it, while the Worker runs the new one.
 * Its answer can look right and be wrong, so the Worker says which code it means:
 * docs/specs/003-system-architecture/architecture.md, "While a new version comes".
 */
export const SameCode = {
  /** At the object, which runs this code: does what a Worker asks only when that came with the same. */
  answer: async (
    object: object,
    runs: Code,
    { version, method, asked }: AskOfWorker,
  ): Promise<Answered> => {
    if (runs.version !== version) return { runs }
    const work: unknown = Reflect.get(object, method)
    if (typeof work !== 'function') throw new TypeError(`nothing here is called ${method}`)
    return { said: await Reflect.apply(work, object, asked) }
  },

  /** At the Worker: the object, which is asked again until it runs the same code. */
  asking: <Inside extends AskedByCode>(
    object: Inside,
    { code: { version, built }, ofAnyCode, most, now, wait, note }: Waiting<Inside>,
  ): Inside => {
    const takesAny = new Set<PropertyKey>(ofAnyCode)

    const askUntilSame = async (method: string, asked: readonly unknown[]): Promise<unknown> => {
      const began = now()
      for (let next = 100; ; next = Math.min(next * 2, MOST_BETWEEN)) {
        const answered = await object.ask(version, method, asked)
        const took = now() - began
        const why = (what: string) => `${method} ${what} ${took} ms`
        if ('said' in answered) {
          const what = 'an object ran other code than the Worker, and was waited for'
          if (next > 100) note({ level: 'info', what, why: why('took') })
          return answered.said
        }
        if (answered.runs.built > built) {
          const what = 'an object ran newer code than the Worker'
          note({ level: 'info', what, why: why('was asked after') })
          // Whoever is sent on is told no sooner, or would come back to this Worker again and again.
          await wait(Math.min(most, MOST_BETWEEN))
          throw new WorkerIsOlder(what, object)
        }
        if (took >= most) {
          const what = 'an object still runs other code than the Worker'
          note({
            level: 'warn',
            what,
            why: `${why('waited')}: ${answered.runs.version}, not ${version}`,
          })
          throw new StillRenewing(what, object)
        }
        await wait(next)
      }
    }

    return new Proxy(object, {
      get: (_, method) =>
        takesAny.has(method)
          ? Reflect.get(object, method)
          : (...asked: readonly unknown[]) => askUntilSame(String(method), asked),
    })
  },
} as const
