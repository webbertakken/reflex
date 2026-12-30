import { GitHub, People } from '@reflex/sign-in'
import { note, Strangers } from '@reflex/strangers'
import versions from 'virtual:versions'
import { Accounts as AccountsObject } from './accounts.ts'
import { Door, type Taken } from './door.ts'
import type { Env } from './env.ts'
import { pageFiles } from './files.ts'
import { FramedBy } from './framed-by.ts'
import { LinesSetting } from './lines-setting.ts'
import { Project as ProjectObject } from './project.ts'
import { Remembered } from './remembered.ts'
import { SameCode } from './same-code.ts'
import { wantsHtml } from './say.ts'
import type { SignIn } from './way-in.ts'
import { WhileRenewing } from './while-renewing.ts'

/** What strangers sent within this minute. */
const strangers = Strangers.count(Date.now)

/** Who showed a key or a session within this minute that is none. */
const guessers = Strangers.count(Date.now)

/** What each key and each session asked within this minute. */
const callers = Strangers.count(Date.now, 600)

/** How often all that is kept of each project was taken along within this minute. */
const exports = Strangers.count(Date.now, 3)

/** Where messages went within this minute, and by which keys they came. */
const places = Remembered.of<Taken>(Date.now)
const keys = Remembered.of<readonly string[]>(Date.now)

/** For so long somebody waits who can be told something else meanwhile. */
const SOON = 1500

/**
 * How an object is waited for that still runs the code before a deploy. A browser is soon told what goes
 * on, and asks again by itself. Whoever else asks waits until it is there.
 */
const patienceOf = (request: Request): number => (wantsHtml(request) ? SOON : 25_000)

const waitingFor = (most: number) => ({
  most,
  now: Date.now,
  wait: (time: number) => new Promise<void>((resolve) => setTimeout(resolve, time)),
  note,
})

/** Who may frame a page. A name that is no origin counts for nobody, and that is written down. */
const framedBy = (env: Env): readonly string[] => {
  const { origins, wrong } = FramedBy.read(env.REFLEX_FRAMED_BY)
  if (wrong.length > 0) {
    const what = 'REFLEX_FRAMED_BY takes whole origins with https, or with http on this machine'
    note({ level: 'warn', what, why: wrong.join(' ') })
  }
  return origins
}

/** Whether it is at home, and so keeps whole log lines. What it is told of them and cannot be is written down. */
const keepsLines = (env: Env): boolean => {
  const { wrong } = LinesSetting.read(env)
  if (wrong.length > 0) {
    const what = 'REFLEX_LINES_DAYS takes 1 to 365, and REFLEX_LINES_GB 1 to 10000'
    note({ level: 'warn', what, why: wrong.join(' ') })
  }
  return env.AT_HOME === 'yes' || env.AT_HOME === 'with keys'
}

/** How a person gets in. Without an app at GitHub nobody can, and only keys open anything. */
const signIn = (env: Env): SignIn | null => {
  const { REFLEX_GITHUB_ID: id, REFLEX_GITHUB_SECRET: secret } = env
  if (!id || !secret) return null

  const { numbers, wrong } = People.read(env.REFLEX_PEOPLE)
  if (wrong.length > 0) {
    const what = 'REFLEX_PEOPLE takes the numbers of accounts at GitHub, and no names'
    note({ level: 'warn', what, why: wrong.join(' ') })
  }
  return {
    isForEverybody: env.REFLEX_OPEN === 'yes',
    mayOpen: (number) => env.REFLEX_OPEN === 'yes' || numbers.has(number),
    github: GitHub.as({ id, secret, ask: (address, init) => fetch(address, init) }),
  }
}

type Waits = { readonly most: number; readonly throwsRenewing: boolean }

const doorOf = (env: Env, { most, throwsRenewing }: Waits) => {
  const patience = waitingFor(most)
  return Door.of({
    throwsRenewing,
    atHome: env.AT_HOME === 'yes',
    keepsLines: keepsLines(env),
    key: env.REFLEX_KEY || null,
    signIn: signIn(env),
    accounts: SameCode.asking(env.ACCOUNTS.getByName('all'), {
      code: { version: versions.accounts, built: versions.built },
      ofAnyCode: ['takes'],
      ...patience,
    }),
    places,
    keys,
    strangers,
    guessers,
    callers,
    exports,
    framedBy: framedBy(env),
    now: Date.now,
    zone: env.AT_HOME === 'yes' ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'UTC',
    project: (object, isOneOfSeveral = false) =>
      SameCode.asking(env.PROJECT.getByName(object), {
        code: { version: versions.project, built: versions.built },
        // What a project is called is the same in any code.
        ofAnyCode: ['take', 'face'],
        ...patience,
        ...(isOneOfSeveral && { most: Math.min(most, SOON) }),
      }),
    files: pageFiles,
    note,
  })
}

/** How an object answers a whole request: by its own code, and it hands that to nobody. */
const answerAsObject = (request: Request, env: Env): Promise<Response> =>
  doorOf(env, { most: 0, throwsRenewing: false })(request)

// They get this here, for the version of an object is a digest of its own file, and no page is in that.
export class Project extends ProjectObject {
  fetch(request: Request): Promise<Response> {
    return answerAsObject(request, this.env)
  }
}

export class Accounts extends AccountsObject {
  fetch(request: Request): Promise<Response> {
    return answerAsObject(request, this.env)
  }
}

export default {
  fetch: (request: Request, env: Env): Promise<Response> =>
    WhileRenewing.answer(request, {
      atOnce: () => doorOf(env, { most: 0, throwsRenewing: true })(request),
      patiently: () => doorOf(env, { most: patienceOf(request), throwsRenewing: false })(request),
      note,
    }),
}
