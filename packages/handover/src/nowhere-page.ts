import { Alike } from './alike.ts'
import { AsksIn } from './asks-in.ts'
import type { Clock } from './clock.ts'
import { say, type Wording } from './wording.ts'

/** So many projects stand here at most, for the first page has all of them. */
const MOST = 8
const MOST_ALIKE = 3

const NUMBER = /^\d+$/

/** The pages of whole lines, which only a Reflex at home has. */
const OF_LINES: ReadonlySet<string> = new Set(['errors', 'lines'])

/** What somebody can reach, by the name of each account, which is empty at home. */
type Reachable = {
  readonly name: string
  readonly projects: readonly string[]
  /** What was ended, and when it is gone for good. */
  readonly ended: readonly { readonly name: string; readonly gone: number }[]
}

type Asked = {
  readonly origin: string
  /** The address, as it stands behind the origin. */
  readonly path: string
  readonly accounts: readonly Reachable[]
  /** Who asks, by their name at GitHub, or null for a program and at home. */
  readonly reader: string | null
  readonly keepsLines: boolean
  /** What people call a project, where that is not its address. */
  readonly calledBy: (project: string) => string | undefined
  readonly clock: Clock
}

/** A word of an address, and whether it leads anywhere. */
export type WordOfAddress = {
  readonly word: string
  readonly is: 'there' | 'wrong' | 'unread'
  /** Where the address up to this word leads. */
  readonly at: string
  readonly says: string
}

/** Somewhere that they can go on to. */
export type WayOn = {
  readonly at: string
  /** The project that it is or belongs to. */
  readonly project: string
  /** Which page of it, or null for the project itself. */
  readonly page: string | null
}

/** All that is said where nothing is: docs/specs/004-interface-design/pages.md, "Where nothing is". */
export type NowherePage = {
  readonly says: Wording
  readonly below: Wording
  readonly words: readonly WordOfAddress[]
  readonly near: { readonly name: string; readonly ways: readonly WayOn[] }
  /** What to find instead. */
  readonly find: string
  /** Where an account sees to what was ended in it, or null. */
  readonly restore: string | null
  /** What to send to whoever sent the address, or null where nobody could let them in. */
  readonly asks: string | null
}

const decoded = (word: string): string => {
  try {
    return decodeURIComponent(word)
  } catch {
    return word
  }
}

const nameOf = (account: string, project: string): string =>
  account === '' ? project : `${account}/${project}`

const ofProject = (project: string): WayOn => ({ at: `/${project}`, project, page: null })

const pagesOf = (project: string, keepsLines: boolean): readonly WayOn[] => [
  ofProject(project),
  ...[
    ['happened', 'What happened'],
    ['measured', 'What is measured'],
    ...(keepsLines
      ? [
          ['errors', 'Errors'],
          ['logs', 'Log lines'],
        ]
      : []),
  ].map(([within, page = '']) => ({ at: `/${project}/${within}`, project, page })),
]

/** The words of an address up to the one at which it goes wrong, and what each of them is. */
const readIn = (
  words: readonly string[],
  wrongAt: number,
  says: readonly string[],
): readonly WordOfAddress[] =>
  words.map((word, at) => ({
    word,
    is: at < wrongAt ? 'there' : at === wrongAt ? 'wrong' : 'unread',
    at: `/${words
      .slice(0, at + 1)
      .map(encodeURIComponent)
      .join('/')}`,
    says: says[at] ?? 'not looked for',
  }))

/** What stands in the field to find by: the word that leads nowhere, as somebody would say it. */
const findable = (word: string | undefined): string =>
  (word ?? '').replaceAll(/[-_/]+/g, ' ').trim()

type Said = Pick<NowherePage, 'says' | 'below' | 'near'> & Partial<NowherePage>

/** All of one question that its answers need. */
type Inside = {
  readonly asked: Asked
  readonly words: readonly string[]
  /** How many words name the account, which is none at home. */
  readonly before: readonly string[]
}

const near = (alike: readonly WayOn[], otherwise: NowherePage['near']): NowherePage['near'] =>
  alike.length > 0 ? { name: 'Did you mean', ways: alike } : otherwise

const some = (name: string, projects: readonly string[]): NowherePage['near'] => ({
  name,
  ways: projects.slice(0, MOST).map(ofProject),
})

const allIn = ({ accounts }: Asked): readonly string[] =>
  accounts.flatMap(({ name, projects }) => projects.map((one) => nameOf(name, one)))

/** The projects of which one word nearly is the name, each with what the address asks of it. */
const alikeTo = (
  words: readonly string[],
  asked: Asked,
): readonly (WayOn & { readonly project: string })[] => {
  const all = allIn(asked)
  const found = words.map((word) =>
    Alike.to(word, all, (one) => [one.slice(one.indexOf('/') + 1), asked.calledBy(one) ?? '']),
  )
  const at = found.findIndex((some_) => some_.length > 0)
  const rest = words.slice(at + 1).map((word) => `/${encodeURIComponent(word)}`)
  return (found[at] ?? [])
    .slice(0, MOST_ALIKE)
    .map((project) => ({ at: `/${project}${rest.join('')}`, project, page: null }))
}

/** Nobody hears whether something is there that is not theirs, so both are said in the same words. */
const notTheirs = ({ asked, words }: Inside): Said => {
  const { origin, path, reader } = asked
  const [account = ''] = words
  const isAnAccount = account !== '_'
  return {
    says: say`Nothing opens for you at this address.`,
    below: isAnAccount
      ? say`There is nothing here, or it is in an account that you are not in. Reflex never says which of the two.`
      : say`Reflex has no such page.`,
    words: readIn(words, 0, [isAnAccount ? 'no account of yours' : 'no page']),
    near: near(alikeTo(words, asked), some('Your projects', allIn(asked))),
    ...(reader !== null &&
      isAnAccount && {
        asks: AsksIn.intoAccount({ origin, path, account, name: reader }),
      }),
  }
}

const noProject = ({ asked, words, before }: Inside, its: Reachable, project: string): Said => {
  const gone = its.ended.find(({ name }) => name === project)
  const inIt = its.projects.map((one) => nameOf(its.name, one))
  const alike = alikeTo(words.slice(before.length), asked)
  const nearest = alike[0]?.project
  return {
    // The word that leads nowhere would find nothing either.
    find: findable((nearest ?? project).split('/').at(-1)),
    near: near(alike, some(its.name === '' ? 'Your projects' : `In ${its.name}`, inIt)),
    ...(gone === undefined
      ? {
          says: say`${its.name || 'This Reflex'} has no project ${project}.`,
          below:
            nearest !== undefined
              ? say`${{ is: 'name', text: nearest }} is called nearly the same.`
              : say`Is it new? Its page begins once an agent has handed over what the project may tell.`,
          words: readIn(words, before.length, [...before, 'no project']),
        }
      : {
          says: say`${project} was deleted.`,
          below: say`It is gone for good ${asked.clock.toCome(gone.gone)}. Until then it can be restored, with all that is in it.`,
          words: readIn(words, before.length, [...before, 'deleted']),
          restore: `/${its.name}#ending`,
        }),
  }
}

const noPage = ({ asked, words, before }: Inside, project: string): Said => {
  const within = words.slice(before.length + 1)
  const pages = pagesOf(project, asked.keepsLines)
  const [first = '', ...rest] = within
  const called = { is: 'name', text: project } as const
  if (rest.length === 0 && NUMBER.test(first)) {
    return {
      says: say`${called} has no problem ${first}.`,
      below: say`Each project counts its problems by itself, and its first error is problem 1.`,
      words: readIn(words, before.length + 1, [...before, 'a project', 'no problem']),
      near: { name: 'What it has', ways: pages },
      find: '',
    }
  }
  if (OF_LINES.has(first) && !asked.keepsLines) {
    return {
      says: say`Lines of ${called} are not kept here.`,
      below: say`Only a Reflex on a machine of your own keeps the log. What goes wrong is on the page of the project, by problem.`,
      words: readIn(words, before.length + 1, [...before, 'a project', 'only at home']),
      near: { name: 'What it has', ways: pages },
      find: '',
    }
  }
  const isKnown = pages.some(({ at }) => at === `/${project}/${first}`)
  const wrong = isKnown ? rest.join('/') : first
  const alike = isKnown
    ? []
    : Alike.to(wrong, pages, ({ at, page }) => [at.slice(project.length + 2), page ?? ''])
  return {
    says: say`${called} has nothing called ${wrong}.`,
    below: say`The project is there, and this page of it is not.`,
    words: readIn(words, before.length + 1 + Number(isKnown), [
      ...before,
      'a project',
      ...(isKnown ? ['a page of it'] : []),
      'not there',
    ]),
    near: near(alike.slice(0, MOST_ALIKE), { name: 'What it has', ways: pages }),
  }
}

export const NowherePage = {
  of: (asked: Asked): NowherePage => {
    const words = asked.path.split('/').filter(Boolean).map(decoded)
    const isHome = asked.accounts.some(({ name }) => name === '')
    const [account, project = ''] = isHome ? ['', ...words] : words
    const inside = { asked, words, before: isHome ? [] : ['an account of yours'] }
    const its = asked.accounts.find(({ name }) => name === account)

    const said =
      its === undefined
        ? notTheirs(inside)
        : its.projects.includes(project)
          ? noPage(inside, nameOf(its.name, project))
          : noProject(inside, its, project)
    return {
      words: [],
      find: findable(words.at(-1)),
      restore: null,
      asks: null,
      ...said,
    }
  },
} as const
