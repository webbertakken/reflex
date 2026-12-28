/** The last five are of a map in sections, which has one of its own for each part of the file. */
const KEPT = ['version', 'sources', 'mappings', 'sections', 'offset', 'line', 'column', 'map']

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

const decoded = (path: string): string | null => {
  try {
    return decodeURIComponent(path)
  } catch {
    return null
  }
}

/**
 * The source map that a script names in its last line, as a path in the folder of the site. Null when
 * it names none, holds it itself or has it from another host.
 */
export const mapNamedIn = (file: string, script: string): string | null => {
  const name = script.match(/(?:^|\n)\/\/[#@] ?sourceMappingURL=(\S+)\s*$/)?.[1]
  if (name === undefined) return null

  const site = 'https://site.invalid'
  const at = URL.parse(name, `${site}/${file.split('/').map(encodeURIComponent).join('/')}`)
  return at?.origin === site ? decoded(at.pathname.slice(1)) : null
}

/**
 * Each script with the map that belongs to it: the one that it names, for some packers call that
 * otherwise, or else the one that is called after it.
 */
export const scriptsWithMaps = (
  named: ReadonlyMap<string, string | null>,
  maps: readonly string[],
): readonly { readonly file: string; readonly map: string }[] => {
  const byName = [...named].flatMap(([file, map]) =>
    map !== null && maps.includes(map) ? [{ file, map }] : [],
  )
  const [files, taken] = [
    new Set(byName.map(({ file }) => file)),
    new Set(byName.map(({ map }) => map)),
  ]
  const rest = maps
    .filter((map) => !taken.has(map))
    .map((map) => ({ file: map.slice(0, -'.map'.length), map }))
    .filter(({ file }) => !files.has(file))

  return [...byName, ...rest]
}
