import { describe, expect, it } from 'vitest'
import { WordsIndex } from './words-index.ts'

const { matchOf, ofField, ofPart } = WordsIndex

describe('what the index of words is asked', () => {
  it('is every three letters that stand together, in one of these texts and in each of those', () => {
    expect(matchOf([['ship', 'boat'], ['a"b']])).toBe(
      '(("shi" AND "hip") OR ("boa" AND "oat")) AND (("a""b"))',
    )
    expect(matchOf([['🚢ab']])).toBe('(("🚢ab"))')
  })

  it('is the words of a part, the first one with its bracket', () => {
    expect(ofPart('db pool of')).toEqual([['[db'], ['pool']])
    expect(ofPart('x')).toEqual([])
  })

  it('is the name of a field and its value, in each way in which a program writes it', () => {
    expect(ofField('cwd', '/é')).toEqual([
      expect.arrayContaining(['"cwd":"/é', '"cwd": "\\/\\u00e9']),
    ])
    expect(ofField('cwd', '/home')).toEqual([['/home', '\\/home'], ['"cwd"']])
    expect(ofField('says', 'a "b"')[0]).toEqual(['a "b"', 'a \\"b\\"'])
  })

  it('is a short value behind the name of its field', () => {
    expect(ofField('quay', '7')).toEqual([['"quay":7', '"quay": 7', '"quay":"7', '"quay": "7']])
  })
})
