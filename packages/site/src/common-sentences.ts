import type { KnownSentence } from '@reflex/problems'

const DRAWN_AGAIN = 'a page that is drawn again'
const HOOKS = 'hooks that come and go'
const PIECE = 'a piece of a page that is gone'

/** React says a number instead of a sentence on a built site: https://react.dev/errors */
const ofReact = (): readonly KnownSentence[] => [
  {
    words: 'Minified React error #418',
    owner: 'product',
    repair: DRAWN_AGAIN,
    means: 'The page that was built is not what the browser draws, so it is drawn again.',
  },
  {
    words: 'Minified React error #423',
    owner: 'product',
    repair: DRAWN_AGAIN,
    means: 'Drawing the page in the browser failed at first, so all of it is drawn again.',
  },
  {
    words: 'Minified React error #185',
    owner: 'product',
    means: 'A part of the page keeps changing itself, over and over.',
  },
  {
    words: 'Minified React error #130',
    owner: 'product',
    means: 'A part of the page is not there.',
  },
  {
    words: 'Minified React error #300',
    owner: 'product',
    repair: HOOKS,
    means: 'A part of the page runs fewer hooks than the time before.',
  },
  {
    words: 'Minified React error #310',
    owner: 'product',
    repair: HOOKS,
    means: 'A part of the page runs more hooks than the time before.',
  },
]

/** A page comes in pieces, and a new release takes those of the old one along. */
const ofPackers = (): readonly KnownSentence[] =>
  [
    'Loading chunk [number] failed',
    'Loading CSS chunk [number] failed',
    'Failed to fetch dynamically imported module',
    'error loading dynamically imported module',
    'Importing a module script failed',
  ].map((words) => ({
    words,
    owner: 'product',
    repair: PIECE,
    means: 'A piece of a page did not load.',
  }))

const ofBrowsers = (): readonly KnownSentence[] =>
  [
    "Cannot read properties of undefined (reading '[name]')",
    "Cannot read properties of null (reading '[name]')",
    "undefined is not an object (evaluating '[code]')",
    "null is not an object (evaluating '[code]')",
    "Can't find variable: [name]",
    '[name] is undefined',
    '[name] is null',
    '[name] is not a function',
    '[name] is not defined',
    'Maximum call stack size exceeded',
    'too much recursion',
  ].map((words) => ({ words, owner: 'product' }))

/** The connection or the disk of a visitor, which no release repairs. */
const ofTheVisitor = (): readonly KnownSentence[] =>
  [
    'Failed to fetch',
    'NetworkError when attempting to fetch resource',
    'Load failed',
    'The quota has been exceeded',
  ].map((words) => ({ words, owner: 'user' }))

/**
 * What Chrome, Firefox, Safari, React and the packers say, whatever the site is. A function, so that
 * a site which does not use it does not carry it.
 */
export const commonSentences = (): readonly KnownSentence[] => [
  ...ofReact(),
  ...ofPackers(),
  ...ofBrowsers(),
  ...ofTheVisitor(),
]
