import type { CodeHome, CodeSeen, LogLineShown } from '@reflex/ledger'
import { ReadLine, Sections, type Level, type PlaceWithCode, type Section } from '@reflex/lines'
import type { Clock } from './clock.ts'
import { LinePieces } from './line-pieces.ts'
import { LinesQuery } from './lines-query.ts'

/** Something that a line says of itself, and where the lines are that say it too, or do not. */
export type LineValue = {
  readonly name: string
  readonly value: string
  readonly only: string
  readonly without: string
}

/** A line as a person reads it: docs/specs/004-interface-design/pages.md, "A line". */
export type LineRead = {
  readonly number: number
  readonly at: string
  readonly level: Level
  readonly from: LineValue
  readonly part: LineValue | null
  readonly fields: readonly LineValue[]
  readonly sections: readonly Section[]
  /** Where the code lies that it names. */
  readonly home: CodeHome
  /** Its fields as they stand at the end of its first row. */
  readonly tail: string | null
  /** All of it, as it was written. */
  readonly line: string
}

/** Where a value of a line leads to: a source to the list that its page belongs to, all else to the lines. */
export type LineLinks = {
  readonly list: string
  readonly lines: string
  readonly query: LinesQuery
}

const placesWithCode = (sections: readonly Section[]): readonly PlaceWithCode[] =>
  sections
    .flatMap((section) => (section.is === 'stack' ? section.runs : []))
    .flatMap((run) => (run.isOwn ? run.places : []))
    .filter(({ code }) => code.length > 0)

const codeInText = ({ file, line, code }: PlaceWithCode): readonly string[] => [
  '',
  `The code at ${file}:${line}, as it was then:`,
  '',
  ...code.map(({ number, text, isMarked }) => `    ${isMarked ? '>' : ' '} ${number} | ${text}`),
]

export const LineRead = {
  of: (
    { number, at, level, from, part, fields, fieldsAt, line }: LogLineShown,
    { folders, editor, around }: CodeSeen,
    { list, lines, query }: LineLinks,
    clock: Clock,
  ): LineRead => {
    const leading = (to: string, name: string, value: string): string =>
      to + LinesQuery.written([...query, [name, value]])
    const field = (name: string, value: string): LineValue => ({
      name,
      value,
      only: leading(lines, 'field', `${name}:${value}`),
      without: leading(lines, 'not-field', `${name}:${value}`),
    })

    return {
      number,
      at: clock.exact(at),
      level,
      from: {
        name: 'source',
        value: from,
        only: leading(list, 'from', from),
        without: leading(list, 'not-from', from),
      },
      part: part === null ? null : field('part', part),
      fields: Object.entries(fields).map(([name, value]) => field(name, LinePieces.inWords(value))),
      sections: Sections.of(line, folders, around),
      home: { folders, editor },
      tail: fieldsAt === null ? null : line.slice(fieldsAt).split('\n', 1).join(''),
      line,
    }
  },

  /** What it says in a row: the fault of a crash report, and of all else its words without part and fields. */
  said: ({ line, tail, sections: [first] }: LineRead): string => {
    if (first?.is === 'crash') return first.said
    const [row = ''] = line.split('\n', 1)
    const { part, said } = ReadLine.pieces(line, tail === null ? null : row.length - tail.length)
    return said.trim() || part.trim() || 'It has no words'
  },

  /** The makers' own places in it whose code came with it, the last call first. */
  placesWithCode,

  text: ({
    number,
    at,
    level,
    from,
    part,
    fields,
    line,
    sections,
  }: LineRead): readonly string[] => [
    `Number ${number}, ${at}, ${level}, from ${from.value}${part === null ? '' : `, part ${part.value}`}.`,
    '',
    ...line.split('\n').map((row) => `    ${row}`),
    '',
    ...fields.map(({ name, value }) => `- ${name}: ${value}`),
    ...placesWithCode(sections).flatMap(codeInText),
  ],
} as const
