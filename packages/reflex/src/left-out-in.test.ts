import { describe, expect, it } from 'vitest'
import { leftOutIn } from './left-out-in.ts'

const words = 'Left out: events.0 has to be an event of the vocabulary. All else is taken.'

describe('what Reflex left out of a message', () => {
  it('is what its answer says', () => {
    expect(leftOutIn(new Response(null, { status: 200 }), words)).toBe(words)
  })

  it.each([
    [204, ''],
    [200, '<html>Welcome to another server</html>'],
    [400, words],
  ])('is nothing in an answer of %i that says %j', (status, said) => {
    expect(leftOutIn(new Response(null, { status }), said)).toBeNull()
  })
})
