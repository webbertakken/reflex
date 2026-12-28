import { RecognisedSentence } from '@reflex/problems'
import { describe, expect, it } from 'vitest'
import { programSentences } from './program-sentences.ts'
import { wordsOf } from './thrown.ts'

const knownIn = (thrown: unknown) =>
  RecognisedSentence.in(wordsOf(thrown), programSentences('user'))?.words

const withCode = (error: Error, code: unknown) => Object.assign(error, { code })

describe('what an error of a program says', () => {
  it('is found in what caused it, as when Node cannot connect', () => {
    const cause = withCode(new AggregateError([]), 'ECONNREFUSED')

    expect(knownIn(new TypeError('fetch failed', { cause }))).toBe('ECONNREFUSED')
    expect(knownIn(new TypeError('fetch failed'))).toBe('fetch failed')
  })

  it.each([
    [new Error("ENOENT: no such file or directory, open '/home/me/secret'"), /^ENOENT/],
    [new Error("Cannot find module 'harbour-crane'"), /^Cannot find module '\[name\]'$/],
    [new SyntaxError(`Unexpected token 'x', "x" is not valid JSON`), /^is not valid JSON$/],
    ['fetch failed', /^fetch failed$/],
  ])('is known in %s', (thrown, words) => {
    expect(knownIn(thrown)).toMatch(words)
  })

  it('is nothing for what cannot be written', () => {
    expect(wordsOf(Object.create(null))).toBe('')
    expect(wordsOf(withCode(new Error('no'), 7))).toBe('Error: no')
  })

  it('ends for an error that is its own cause', () => {
    const error = new Error('round')
    error.cause = error

    expect(wordsOf(error).split('\n')).toHaveLength(4)
  })
})
