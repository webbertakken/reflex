import { describe, expect, it } from 'vitest'
import { Column, onlyRow } from './sql.ts'

const row = {
  runs: 7,
  word: 'Day.New',
  list: '[1,2]',
  object: '{}',
  number: '7',
  seen: new Uint8Array([1, 128]).buffer,
  nothing: null,
}

const isList = (value: object): value is unknown[] => Array.isArray(value)

describe('the only row', () => {
  it('is there, and there is no other', () => {
    expect(onlyRow([row])).toBe(row)
    expect(() => onlyRow([])).toThrow('0 rows, and not one')
    expect(() => onlyRow([row, row])).toThrow('2 rows, and not one')
  })
})

describe('a column', () => {
  it('is read as what it has to be', () => {
    expect(Column.number(row, 'runs')).toBe(7)
    expect(Column.text(row, 'word')).toBe('Day.New')
    expect(Column.bytes(row, 'seen')).toEqual(new Uint8Array([1, 128]))
    expect(Column.oneOf(row, 'word', ['Day.New', 'Week.New'])).toBe('Day.New')
    expect(Column.json(row, 'list', isList)).toEqual([1, 2])
    expect(Column.orNull(row, 'runs')).toBe(7)
    expect(Column.orNull(row, 'nothing')).toBeNull()
  })

  it('fails at once when it is something else, or not there', () => {
    const reads = {
      'word is no number': () => Column.number(row, 'word'),
      'runz is no number': () => Column.number(row, 'runz'),
      'nothing is no text': () => Column.text(row, 'nothing'),
      'word is no bytes': () => Column.bytes(row, 'word'),
      'word is no yes or no': () => Column.oneOf(row, 'word', ['yes', 'no']),
      'object is no JSON of its kind': () => Column.json(row, 'object', isList),
      'number is no JSON of its kind': () => Column.json(row, 'number', isList),
    }

    for (const [told, read] of Object.entries(reads)) {
      expect(read).toThrow(new TypeError(told))
    }
    expect(() => Column.orNull(row, 'word')).toThrow(new TypeError('word is no number'))
  })
})
