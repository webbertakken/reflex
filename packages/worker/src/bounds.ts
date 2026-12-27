/** The digest of a text, as a rule for a page names one. */
const digestOf = async (text: string): Promise<string> => {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return btoa(String.fromCodePoint(...new Uint8Array(bytes)))
}

/** What the page may do: ask this Reflex alone, show no script or style but its own, and stand in these frames. */
export const boundsOf = async (
  styles: readonly string[],
  framedBy: readonly string[],
): Promise<string> => {
  const digests = await Promise.all(styles.map(digestOf))
  return [
    "default-src 'none'",
    `style-src ${digests.map((digest) => `'sha256-${digest}'`).join(' ')}`,
    "script-src 'self'",
    "font-src 'self'",
    "connect-src 'self'",
    'img-src data:',
    "form-action 'self'",
    "base-uri 'none'",
    `frame-ancestors ${framedBy.length === 0 ? "'none'" : framedBy.join(' ')}`,
  ].join('; ')
}
