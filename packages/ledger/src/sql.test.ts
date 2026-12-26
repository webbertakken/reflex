import { describe, expect, it } from 'vitest'
import { Column } from './sql.ts'

const row = { runs: 7, word: 'Day.New', seen: new Uint8Array([1, 128]).buffer, nothing: null }

describe('a column', () => {
  it('is read as what it has to be', () => {
    expect(Column.number(row, 'runs')).toBe(7)
    expect(Column.text(row, 'word')).toBe('Day.New')
    expect(Column.bytes(row, 'seen')).toEqual(new Uint8Array([1, 128]))
  })

  it('fails at once when it is something else, or not there', () => {
    expect(() => Column.number(row, 'word')).toThrow('word is no number')
    expect(() => Column.number(row, 'runz')).toThrow('runz is no number')
    expect(() => Column.text(row, 'nothing')).toThrow('nothing is no text')
    expect(() => Column.bytes(row, 'word')).toThrow('word is no bytes')
  })
})
