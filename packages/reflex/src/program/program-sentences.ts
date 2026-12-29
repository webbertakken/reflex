import type { KnownSentence } from '@reflex/problems'
import { scriptSentences } from '@reflex/problems/script-sentences'

const GONE = 'a module that is not there'
const NO_JSON = 'text that is not JSON'

const ofModules = (): readonly KnownSentence[] =>
  ["Cannot find module '[name]'", "Cannot find package '[name]'"].map((words) => ({
    words,
    owner: 'project',
    repair: GONE,
    means: 'A part of the program was not installed with it.',
  }))

const ofJson = (): readonly KnownSentence[] =>
  [
    'is not valid JSON',
    'in JSON at position [number]',
    'Unexpected end of JSON input',
    'JSON Parse error',
  ].map((words) => ({
    words,
    owner: 'project',
    repair: NO_JSON,
    means: 'The program read text as JSON that is none.',
  }))

/** What the system says of a file. A project that hands it over unread could have said more. */
const ofFiles = (): readonly KnownSentence[] =>
  ['ENOENT: no such file or directory', 'EISDIR: illegal operation on a directory'].map(
    (words) => ({ words, owner: 'project' }),
  )

/** What no release of a tool repairs, though the makers of a server can. */
const ofTheMachine = (owner: KnownSentence['owner']): readonly KnownSentence[] =>
  [
    'ENOSPC: no space left on device',
    'EACCES: permission denied',
    'EPERM: operation not permitted',
    'EROFS: read-only file system',
    'EMFILE: too many open files',
    'EADDRINUSE: address already in use',
    'ECONNREFUSED',
    'ECONNRESET',
    'ETIMEDOUT',
    'ENOTFOUND',
    'EAI_AGAIN',
    'fetch failed',
  ].map((words) => ({ words, owner }))

/** What JavaScript, Node, Bun and the system say, whatever the program is. */
export const programSentences = (
  ownerOfMachine: KnownSentence['owner'],
): readonly KnownSentence[] => [
  ...ofModules(),
  ...ofJson(),
  ...ofFiles(),
  ...ofTheMachine(ownerOfMachine),
  ...scriptSentences(),
]
