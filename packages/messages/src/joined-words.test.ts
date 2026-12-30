import { describe, expect, it } from 'vitest'
import { JoinedWords } from './joined-words.ts'

const { apart } = JoinedWords

// docs/specs/006-counting/names.md, "A name"
describe('words that a program writes as one', () => {
  it('are read one by one', () => {
    expect(['beforeRoundSix', 'BeforeRoundSix', 'FourInARow', 'tide2Night'].map(apart)).toEqual([
      'before round six',
      'before round six',
      'four in a row',
      'tide 2 night',
    ])
    expect(['Days1', 'Days2To7', 'Mp3Player'].map(apart)).toEqual([
      'Days 1',
      'days 2 to 7',
      'mp3 player',
    ])
  })

  it('stay as they are where they are one word, a name or something else', () => {
    const all = [
      'Cpu',
      'GitHub',
      'ChatGPT',
      'Base64',
      'Mp3',
      'IOError',
      'Storm by night',
      '/tools/knots',
      'v2',
      '',
    ]

    expect(all.map(apart)).toEqual(all)
  })
})
