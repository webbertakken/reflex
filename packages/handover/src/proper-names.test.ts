import { describe, expect, it } from 'vitest'
import { withProperNames } from './proper-names.ts'

describe('a name in the words of a program', () => {
  it('is written as people write it', () => {
    expect(withProperNames('Github call to the api failed')).toBe('GitHub call to the API failed')
  })

  it('is left alone within a longer word', () => {
    expect(withProperNames('capital urls')).toBe('capital urls')
  })
})
