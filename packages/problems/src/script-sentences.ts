import type { KnownSentence } from './known-sentence.ts'

/** What Chrome, Firefox, Safari, Node and Bun say when a script goes wrong, whatever it is for. */
export const scriptSentences = (): readonly KnownSentence[] =>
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
