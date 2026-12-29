/** A fact of a thing, on a line under it. */
export const line = (name: string, says: string | undefined): string[] =>
  says === undefined ? [] : [`  - ${name}: ${says}`]

/** A part under its own name, or nothing when there is nothing in it. */
export const section = (name: string, lines: readonly string[]): readonly string[] =>
  lines.length === 0 ? [] : [`## ${name}`, '', ...lines, '']
