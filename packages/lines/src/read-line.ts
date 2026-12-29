import { FaultWords } from './fault-words.ts'
import { Level } from './level.ts'
import { Secrets } from './secrets.ts'
import { StackPlace } from './stack-place.ts'

const MOST_ROWS = 200
const MOST_LETTERS = 64 * 1024

/** What a terminal takes for a colour. */
// oxlint-disable-next-line no-control-regex
const COLOURS = /\u001B\[[\d;]*[A-Za-z]/g

const PARTS = /^(?:\[[^\]\s][^\]]*\]\s*)+/

const CRASH = /^panic\b.*: /

type Fields = Readonly<Record<string, unknown>>

const isFields = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Where the fields begin in a row, which is where the first object begins that goes on to its end. */
const fieldsIn = (row: string): { readonly at: number; readonly fields: Fields } | null => {
  if (!row.endsWith('}')) return null
  for (let at = row.indexOf('{'); at !== -1; at = row.indexOf(' {', at + 1)) {
    const from = row[at] === ' ' ? at + 1 : at
    if (from > 0 && row[from - 1] !== ' ') continue
    try {
      const value: unknown = JSON.parse(row.slice(from))
      if (isFields(value)) return { at: from, fields: value }
    } catch {
      // The object begins further on, or there is none.
    }
  }
  return null
}

const cut = (line: string): string => {
  const rows = line.split('\n')
  const some = rows.slice(0, MOST_ROWS).join('\n')
  const kept = some.slice(0, MOST_LETTERS)
  const letters = line.length - kept.length
  return letters === 0 ? kept : `${kept}\n… (${letters} characters are left out)`
}

/** A number of 53 bits for a text. */
const numberOf = (text: string): number => {
  let [one, two] = [0xdeadbeef, 0x41c6ce57]
  for (let at = 0; at < text.length; at += 1) {
    const letter = text.charCodeAt(at)
    one = Math.imul(one ^ letter, 2654435761)
    two = Math.imul(two ^ letter, 1597334677)
  }
  one = Math.imul(one ^ (one >>> 16), 2246822507) ^ Math.imul(two ^ (two >>> 13), 3266489909)
  two = Math.imul(two ^ (two >>> 16), 2246822507) ^ Math.imul(one ^ (one >>> 13), 3266489909)
  return 4294967296 * (2097151 & two) + (one >>> 0)
}

/** What tells one fault from another in a project, and what is shown of it. */
export type FaultOfLine = {
  readonly key: number
  readonly words: string
  readonly arose: string
  /** The row that its words were made of. */
  readonly row: string
}

export type ReadLine = {
  /** All of it, without secrets and colours. */
  readonly line: string
  readonly part: string | null
  /** Where its fields begin and end in the line, or null without any. */
  readonly fieldsAt: number | null
  readonly fieldsEnd: number | null
  /** Only a warning or an error has one. */
  readonly fault: FaultOfLine | null
}

const partOf = (row: string): string | null => {
  const [parts] = PARTS.exec(row) ?? []
  return parts === undefined
    ? null
    : parts
        .trim()
        .split(/\]\s*\[?/)
        .map((part) => part.replace(/^\[/, ''))
        .filter((part) => part !== '')
        .join(' ')
}

/** What a log line is, read from its words: docs/specs/011-logs/logs.md. */
export const ReadLine = {
  of: (
    {
      level,
      from,
      line: sent,
    }: { readonly level: Level; readonly from: string; readonly line: string },
    folder: string | null,
  ): ReadLine => {
    const line = cut(Secrets.blank(sent.replaceAll(COLOURS, '')))
    const rows = line.split('\n')
    const first = line.split('\n', 1).join('')
    const found = fieldsIn(first)
    const said = found === null ? first : first.slice(0, found.at).trimEnd()
    const part = partOf(said)

    const read = {
      line,
      part,
      fieldsAt: found?.at ?? null,
      fieldsEnd: found && first.length,
    }
    if (!Level.isGrave(level)) return { ...read, fault: null }

    const row = rows.find((one) => CRASH.test(one)) ?? said
    const words = FaultWords.of(row)
    const place = rows.map((one) => StackPlace.read(one, folder)).find((one) => one?.isOwn) ?? null
    return {
      ...read,
      fault: {
        key: numberOf(`${words}\0${place === null ? '' : `${place.file}#${place.in ?? ''}`}`),
        words,
        arose: place === null ? (part ?? from) : StackPlace.short(place),
        row,
      },
    }
  },

  /** Its first row in pieces, of which the middle one is what it says. */
  pieces: (
    line: string,
    fieldsAt: number | null,
  ): { readonly part: string; readonly said: string; readonly fields: string } => {
    const [first = ''] = line.split('\n', 1)
    const [part = ''] = PARTS.exec(first) ?? []
    const end = fieldsAt ?? first.length
    return { part, said: first.slice(part.length, end), fields: first.slice(end) }
  },

  /** The fields that stand between these two in a line. */
  fields: (line: string, at: number | null, end: number | null): Fields => {
    const value: unknown = at === null || end === null ? null : JSON.parse(line.slice(at, end))
    return isFields(value) ? value : {}
  },
} as const
