const KEPT = ['version', 'sources', 'mappings']

/**
 * A source map with nothing in it but which line each part of a packed file came from, or null when
 * it is no JSON. The code itself stays on this machine.
 */
export const withoutCode = (text: string): string | null => {
  try {
    return JSON.stringify(JSON.parse(text), KEPT)
  } catch {
    return null
  }
}
