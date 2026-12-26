import { describe, expect, it } from 'vitest'
import { Column, onlyRow } from './sql.ts'

const row = {
  runs: 7,
  word: 'Day.New',
  list: '[1,2]',
  object: '{}',
  seen: new Uint8Array([1, 128]).buffer,
  nothing: null,
}

const isList = (value: unknown): value is unknown[] => Array.isArray(value)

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
    expect(() => Column.number(row, 'word')).toThrow('word is no number')
    expect(() => Column.number(row, 'runz')).toThrow('runz is no number')
    expect(() => Column.text(row, 'nothing')).toThrow('nothing is no text')
    expect(() => Column.bytes(row, 'word')).toThrow('word is no bytes')
    expect(() => Column.oneOf(row, 'word', ['yes', 'no'])).toThrow('word is no yes or no')
    expect(() => Column.json(row, 'object', isList)).toThrow('object is no JSON of its kind')
    expect(() => Column.orNull(row, 'word')).toThrow('word is no number')
  })
})
