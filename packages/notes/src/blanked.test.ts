import { describe, expect, it } from 'vitest'
import { blanked } from './blanked.ts'

// docs/specs/017-daybook/daybook.md, "What is blanked"
describe('the words of a note', () => {
  it.each([
    ['Ada wrote from ada@harbour.example.', 'Ada wrote from <mail address>.'],
    ['It came from 203.0.113.7, twice.', 'It came from <ip address>, twice.'],
    ['Shown as Bearer abcdefgh12345678, once', 'Shown as Bearer <redacted>, once'],
  ])('lose what nobody may read: %s', (words, kept) => {
    expect(blanked(words)).toBe(kept)
  })

  it.each([
    'The pier answers at 192.168.1.132 and 10.0.0.4, and here at 127.0.0.1.',
    'Version 1.4.3 came out at 19:52, and holds @reflex/notes.',
  ])('keep all else: %s', (words) => {
    expect(blanked(words)).toBe(words)
  })
})
