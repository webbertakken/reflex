import type { LogLineShown } from '@reflex/ledger'
import { ReadLine } from '@reflex/lines'

/** So many fields stand in a row, and so much of each, for the page of a line has all of them. */
const FIELDS = 6
const VALUE = 32

/** A line in one row: the part in brackets, what it says, and the first of its fields, cut short. */
export type LinePieces = {
  readonly part: string
  readonly said: string
  readonly fields: readonly { readonly name: string; readonly value: string }[]
  /** How many rows it has besides the first. */
  readonly more: number
}

/** The end of a path says most, and the beginning of all else. */
const short = (value: string): string => {
  if (value.length <= VALUE) return value
  return value.includes('/') ? `…${value.slice(1 - VALUE)}` : `${value.slice(0, VALUE - 1)}…`
}

export const LinePieces = {
  short,

  /** A value of a field as a person reads it. */
  inWords: (value: unknown): string => (typeof value === 'string' ? value : JSON.stringify(value)),

  of: ({
    line,
    fieldsAt,
    fields,
  }: Pick<LogLineShown, 'line' | 'fieldsAt' | 'fields'>): LinePieces => {
    const { part, said } = ReadLine.pieces(line, fieldsAt)
    return {
      part,
      said,
      fields: Object.entries(fields)
        .slice(0, FIELDS)
        .map(([name, value]) => ({ name, value: short(LinePieces.inWords(value)) })),
      more: line.split('\n').length - 1,
    }
  },
} as const
