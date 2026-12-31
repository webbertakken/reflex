/** The digest of a text, as a rule for a page names one. */
const digestOf = async (text: string): Promise<string> => {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return btoa(String.fromCodePoint(...new Uint8Array(bytes)))
}

/**
 * What the page may do: ask this Reflex alone, show no script or style but its own, and stand in these
 * frames. `own` is where Reflex is, once other software hands its pages on from an address of its own.
 */
export const boundsOf = async (
  styles: readonly string[],
  framedBy: readonly string[],
  own: string | null = null,
): Promise<string> => {
  const [here, frames] = own === null ? ["'self'", framedBy] : [own, ["'self'", ...framedBy]]
  const digests = await Promise.all(styles.map(digestOf))
  return [
    "default-src 'none'",
    `style-src ${digests.map((digest) => `'sha256-${digest}'`).join(' ')}`,
    `script-src ${here}`,
    `font-src ${here}`,
    `connect-src ${here}`,
    `img-src data: ${here}`,
    `form-action ${here}`,
    "base-uri 'none'",
    `frame-ancestors ${frames.length === 0 ? "'none'" : frames.join(' ')}`,
  ].join('; ')
}
