import { describe, expect, it } from 'vitest'
import { Signal } from './signal.ts'

// docs/specs/017-daybook/daybook.md, "What it is about"
describe('what a note is about', () => {
  it.each<[string, Signal]>([
    ['51', { is: 'problem', number: 51 }],
    ['reports/12', { is: 'report', number: 12 }],
    ['happened/build/end/badly', { is: 'event', words: ['build', 'end', 'badly'] }],
    ['happened/visit/part/%2Fnl', { is: 'event', words: ['visit', 'part', '/nl'] }],
    ['measured/moving-a-stop', { is: 'measurement', path: 'moving-a-stop' }],
    ['1.4.3', { is: 'version', name: '1.4.3' }],
  ])('is told by its address: %s', (address, signal) => {
    expect(Signal.read(address)).toEqual(signal)
    expect(Signal.address(signal)).toBe(address)
  })

  it.each([
    'the timetable',
    'reports/x',
    'happened/build',
    'happened/build//badly',
    'happened/a/b/c/d',
    'happened/%E0%A4%A/b',
    'measured/',
    'measured/a/b',
  ])('is nothing that %s names', (address) => {
    expect(Signal.read(address)).toBeNull()
  })
})
