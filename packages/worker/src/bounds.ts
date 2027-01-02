import { FetchedAhead, stylesWith, type Files } from '@reflex/page'

/** The digest of a text, as a rule for a page names one. */
const digestOf = async (text: string): Promise<string> => {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return btoa(String.fromCodePoint(...new Uint8Array(bytes)))
}

const namedBy = async (texts: readonly string[]): Promise<string> =>
  (await Promise.all(texts.map(digestOf))).map((digest) => `'sha256-${digest}'`).join(' ')

/** What stands in a page itself, and may: its styles, and what a browser may fetch ahead. */
type Within = { readonly styles: readonly string[]; readonly rules?: readonly string[] }

/**
 * What the page may do: ask this Reflex alone, show no script or style but its own, and stand in these
 * frames. `own` is where Reflex is, once other software hands its pages on from an address of its own.
 */
export const boundsOf = async (
  { styles, rules = [] }: Within,
  framedBy: readonly string[],
  own: string | null = null,
): Promise<string> => {
  const [here, frames] = own === null ? ["'self'", framedBy] : [own, ["'self'", ...framedBy]]
  const [named, ahead] = await Promise.all([namedBy(styles), namedBy(rules)])
  return [
    "default-src 'none'",
    `style-src ${named}`,
    `script-src ${here}${ahead && ` ${ahead}`}`,
    `font-src ${here}`,
    `connect-src ${here}`,
    `img-src data: ${here}`,
    `form-action ${here}`,
    "base-uri 'none'",
    `frame-ancestors ${frames.length === 0 ? "'none'" : frames.join(' ')}`,
  ].join('; ')
}

/**
 * The same for every page of Reflex itself. All their styles are gone through for it, so that is done
 * once a first page is written, and never for a message.
 */
export const boundsOfPages = (files: Files) => {
  let known: string | null = null
  return async (framedBy: readonly string[]): Promise<string> =>
    (known ??= await boundsOf({ styles: stylesWith(files), rules: [FetchedAhead.rules] }, framedBy))
}
