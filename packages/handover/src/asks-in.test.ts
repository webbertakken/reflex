import { describe, expect, it } from 'vitest'
import { AsksIn } from './asks-in.ts'

const asking = (path: string): string =>
  AsksIn.by({ origin: 'https://reflex.example', path, reader: { name: 'mona', number: 583231 } })

// docs/specs/013-signing-in/signing-in.md, "How it goes"
describe('what somebody sends who is not let in', () => {
  it('goes to the people of the account that the address names', () => {
    expect(asking('/harbour/tram/51?as=text')).toBe(
      'I cannot open https://reflex.example/harbour/tram/51?as=text. Please let me in: my name at GitHub is mona, and people are let in at https://reflex.example/harbour#people',
    )
  })

  it.each(['/', '/?find=tram', '/_/account'])('goes to whoever runs it from %s', (path) => {
    expect(asking(path)).toBe(
      'Please let me open an account at https://reflex.example. My name at GitHub is mona, and my number there is 583231. It goes into REFLEX_PEOPLE.',
    )
  })
})
