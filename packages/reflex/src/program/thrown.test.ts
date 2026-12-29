import { RecognisedSentence } from '@reflex/problems'
import { describe, expect, it } from 'vitest'
import { programSentences } from './program-sentences.ts'
import { sentenceIn, wordsOf } from './thrown.ts'

const knownIn = (thrown: unknown) =>
  RecognisedSentence.in(wordsOf(thrown), programSentences('user'))?.words

const withCode = (error: Error, code: unknown) => Object.assign(error, { code })

// docs/specs/009-sending/server.md, "What the makers call"
describe('the known sentence of an error', () => {
  const vocabulary = { sentences: programSentences('project') }

  it('is all that one process hands to another, which finds the same in it', () => {
    const thrown = new Error("Cannot find module 'harbour-crane'")

    expect(sentenceIn(thrown, vocabulary)).toBe("Cannot find module '[name]'")
    for (const { words } of vocabulary.sentences) expect(sentenceIn(words, vocabulary)).toBe(words)
  })

  it('is none for an error that says nothing known', () => {
    expect(sentenceIn(new Error('of anna'), vocabulary)).toBeNull()
  })
})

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
    [
      new SyntaxError("Expected ',' or ']' after array element in JSON at position 2 (line 1)"),
      /^in JSON at position \[number\]$/,
    ],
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
