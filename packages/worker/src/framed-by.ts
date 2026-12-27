import { OWN_NAMES } from './own-names.ts'

/** A scheme, a host and perhaps a port. A star is in none, and neither is anything that ends a rule. */
const ORIGIN = /^https?:\/\/(?:[a-z\d.-]+|\[[\da-f:.]+\])(?::\d+)?$/

const isOrigin = (word: string): boolean => {
  if (!ORIGIN.test(word)) return false
  const url = URL.parse(word)
  return url?.origin === word && (url.protocol === 'https:' || OWN_NAMES.has(url.hostname))
}

/** Which software may show a page in a frame: docs/specs/004-interface-design/embedded.md. */
export const FramedBy = {
  read: (
    told: string | undefined,
  ): { readonly origins: readonly string[]; readonly wrong: readonly string[] } => {
    const words = (told ?? '').split(/\s+/).filter((word) => word !== '')
    return { origins: words.filter(isOrigin), wrong: words.filter((word) => !isOrigin(word)) }
  },
} as const
