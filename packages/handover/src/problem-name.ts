import type { AboutProblem } from '@reflex/ledger'
import { Lost, type KnownSentence } from '@reflex/problems'
import { capital } from './capital.ts'
import { PageName } from './page-name.ts'
import { withProperNames } from './proper-names.ts'
import { say, type Wording } from './wording.ts'

/** The name of a log line, such as `worker.call.failed` or `store_unusable`: words for a program, with no space. */
const FOR_PROGRAMS = /^[a-z\d]+(?:[._:/-]+[a-z\d]+)+$/i

/** What people read of a page by its address alone, for the makers gave it no name. */
const byAddress = PageName.alone({ names: [], groups: [] })

const wordsOfRoute = (step: string): string =>
  step
    .split('/')
    .filter((word) => !word.startsWith('['))
    .join(' ')
    .replaceAll(/[-_\s]+/g, ' ')
    .trim()

/** Whether the words of a step stand in what went wrong, as those of `/plugin/mail` do in "Plugin mail failed". */
const saysAlready = (what: string, step: string): boolean => {
  const words = wordsOfRoute(step).toLowerCase()
  return words !== '' && what.toLowerCase().includes(words)
}

/** A name that begins with a small letter goes on in the sentence, as in `a room where people play`. */
const isPhrase = (name: string): boolean => /^\p{Ll}/u.test(name)

/** Where it goes wrong, by what its makers call that, or else by the best that the step itself says. */
const whereOf = ({
  place,
  step,
  called,
}: Pick<AboutProblem, 'place' | 'step' | 'called'>): string => {
  const at = place === 'browser' ? 'on' : 'in'
  if (called !== null) return isPhrase(called) ? `${at} ${called}` : `${at} "${called}"`
  if (!step.startsWith('/')) return `in the step "${step}"`
  if (place === 'browser') return step === '/' ? 'on the home page' : `on "${byAddress(step)}"`
  const words = wordsOfRoute(step)
  return words === '' ? `at the ${place}` : `in "${withProperNames(words)}"`
}

/** The part of a program that says it, as in `session: No answer came`. */
const BY_ITS_PART = /^[\w-]+: (?=\S)/

const asSentence = (words: string): string => capital(words.replace(/[.!?]$/, ''))

/** What went wrong, by what its makers say it means, or else by the best of its words. */
const whatOf = ({ words, means }: KnownSentence): string => {
  if (means !== undefined) return asSentence(means)
  return asSentence(
    FOR_PROGRAMS.test(words)
      ? withProperNames(words.replaceAll(/[._:/-]+/g, ' '))
      : words.replace(BY_ITS_PART, ''),
  )
}

/**
 * What a problem is called: what went wrong and where, so that no two of a project are called the
 * same. docs/specs/007-problems/problems.md, "What it is called".
 */
export const ProblemName = {
  of: (about: AboutProblem): Wording => {
    const { place, step, called, harm, file, sentence } = about
    if (place === 'measured') return say`${sentence?.means ?? `${step} is over its budget.`}`
    if (sentence === null) {
      const from = file && ({ is: 'version', text: file } as const)
      // What somebody lost says more than where it was, which its page has.
      if (harm !== null) {
        return say`${capital(Lost.says(harm))}${from ? say`, by an error in ${from}` : ''}.`
      }
      return say`Something went wrong ${whereOf(about)}${from ? say`, from ${from}` : ''}.`
    }
    // The stage of a tool is part of what its sentences mean, until its makers give it a name.
    const isSaid = called !== null || step.startsWith('/')
    const what = whatOf(sentence)
    if (!isSaid || (called === null && saysAlready(what, step))) return say`${what}.`
    // Behind a second clause it would read as if that alone happened there.
    return /[,;]/.test(what)
      ? say`${capital(whereOf(about))}: ${what}.`
      : say`${what} ${whereOf(about)}.`
  },

  /** What went wrong alone, for where it stands beside the place, as in `A piece of a page did not load`. */
  what: ({ sentence, harm }: Pick<AboutProblem, 'sentence' | 'harm'>): string => {
    if (sentence !== null) return whatOf(sentence)
    return harm === null ? 'Something went wrong' : capital(Lost.says(harm))
  },

  /** Whether that says other words than its errors do. */
  isInOtherWords: (sentence: KnownSentence): boolean =>
    whatOf(sentence) !== asSentence(sentence.words),

  where: whereOf,
} as const
