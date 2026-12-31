import { describe, expect, it } from 'vitest'
import { StarsTold } from './stars-told.ts'

const read = (told: unknown) => StarsTold.read(JSON.stringify(told))

describe('the stars that somebody gives', () => {
  it('may go without words', () => {
    expect(read({ of: 'u_81f2', given: 5 })).toEqual({
      read: { of: 'u_81f2', given: 5, words: null },
    })
  })

  it('has words when there are any, and none when they are blank', () => {
    expect(read({ of: 'u_81f2', given: 2, words: ' It still jumps. ' })).toMatchObject({
      read: { words: 'It still jumps.' },
    })
    expect(read({ of: 'u_81f2', given: 2, words: '  ' })).toMatchObject({ read: { words: null } })
  })

  it.each([
    [{ given: 5 }, 'of has to be there'],
    [{ of: 'u_81f2', given: 0 }, 'given has to be 1 to 5'],
    [{ of: 'u_81f2', given: 2.5 }, 'given has to be 1 to 5'],
    [
      { of: 'u_81f2', given: 2, words: 'a'.repeat(2001) },
      'words has to be a text of at most 2000 characters',
    ],
  ])('is refused when something is wrong: %j', (told, why) => {
    expect(read(told)).toEqual({ refused: why })
  })
})
