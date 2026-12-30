import { describe, expect, it } from 'vitest'
import { saidShort } from './said-short.ts'

describe('what a line says, in short', () => {
  it.each([
    ['no room for <num>', 'no room for <num>'],
    ['No room at berth 3.2 for it. Ask the harbour.', 'No room at berth 3.2 for it'],
    ['Is it there? Nobody knows.', 'Is it there?'],
    ['It is over.', 'It is over'],
  ])('is the first sentence of %s', (words, short) => {
    expect(saidShort(words)).toBe(short)
  })

  it('ends at a whole word where a sentence is too long to quote', () => {
    const short = saidShort(`${'berth '.repeat(16)}full: nothing more fits in here`)
    expect(short).toBe(`${'berth '.repeat(16)}…`.replace(' …', '…'))
    expect(saidShort('x'.repeat(130))).toBe(`${'x'.repeat(100)}…`)
  })
})
