import { describe, expect, it } from 'vitest'
import cases from '../../../crates/reflex-telemetry/tests/sentences.json' with { type: 'json' }
import type { KnownSentence } from './known-sentence.ts'
import { RecognisedSentence } from './recognised-sentence.ts'

const diskIsFull: KnownSentence = {
  words: 'no space left on device while pulling [image]',
  owner: 'project',
  repair: 'a disk that is full',
}
const codeIsWrong: KnownSentence = { words: "error: can't find [name] in [file]", owner: 'user' }
const imageIsNew: KnownSentence = { words: '[image] is not here yet', owner: 'project' }

const list = [diskIsFull, codeIsWrong, imageIsNew]

/** The one sentence with these words, if it is in the error. */
const finds = (words: string, error: string) =>
  RecognisedSentence.in(error, [{ words, owner: 'project' }]) !== null

describe('RecognisedSentence.in', () => {
  it('tells the sentence, and not a word of what fills its blank', () => {
    const error = 'Oh no: no space left on device while pulling secret-studio/unannounced-game:1.2!'

    expect(RecognisedSentence.in(error, list)).toEqual(diskIsFull)
  })

  it('finds it on any line of a log, whichever machine wrote the log', () => {
    const lines = ['Building the game', "game.ts(12): error: can't find Boss in level.ts", 'Failed']

    expect(RecognisedSentence.in(lines.join('\n'), list)).toEqual(codeIsWrong)
    expect(RecognisedSentence.in(lines.join('\r\n'), list)).toEqual(codeIsWrong)
  })

  // problems.md, "Known sentences"
  it('tells the first of the list, not the first of the log', () => {
    const log = 'game:1.2 is not here yet\nno space left on device while pulling game:1.2'

    expect(RecognisedSentence.in(log, list)).toEqual(diskIsFull)
    expect(RecognisedSentence.in(log, list.toReversed())).toEqual(imageIsNew)
  })

  it('knows nothing of an error that holds none of them', () => {
    expect(RecognisedSentence.in('Something else went wrong', list)).toBeNull()
    expect(RecognisedSentence.in('', list)).toBeNull()
    expect(RecognisedSentence.in('no space left on device while pulling game:1.2', [])).toBeNull()
  })

  it.each([
    ['at the start', '[file] is gone', 'a.png is gone', ' is gone'],
    ['in the middle', "can't load [file] again", "can't load a.png again", "can't load  again"],
    ['at the end', "can't load [file]", "can't load a.png", "can't load \r"],
    ['of two words', "can't load [source file]", "can't load a.png", "can't load "],
    ['next to a word', 'line[number]', 'line12', 'line'],
  ])('wants something in a blank %s', (_, words, filled, empty) => {
    expect(finds(words, filled)).toBe(true)
    expect(finds(words, empty)).toBe(false)
  })

  it('takes a word that is only partly a blank', () => {
    expect(finds('after [number]ms of [number]ms', 'after 12ms of 20ms')).toBe(true)
  })

  it('wants its parts in their order, on one line', () => {
    expect(finds("can't find [name] in [file]", "can't find Boss in level.ts")).toBe(true)
    expect(finds("can't find [name] in [file]", "Boss in level.ts can't find")).toBe(false)
    expect(finds("can't find [name] in [file]", "can't find Boss\nBoss in level.ts")).toBe(false)
  })

  it('is never found inside a longer word, and still beside one', () => {
    expect(finds('error 12', 'error 123')).toBe(false)
    expect(finds('refused', 'unrefused')).toBe(false)
    expect(finds('refused [port]', 'unrefused 80')).toBe(false)
    expect(finds('[port] refused', '80 refuseds')).toBe(false)
    expect(finds('refused', 'unrefused, then refused')).toBe(true)
    expect(finds('[port] refused', 'port refuseds, port refused')).toBe(true)
  })

  it('takes brackets that hold no kind of word as they are', () => {
    expect(finds('[Licence::Client] error', '[Licence::Client] error')).toBe(true)
    expect(finds('[Licence::Client] error', 'any error')).toBe(false)
  })

  it('takes signs for themselves', () => {
    expect(finds('a (b|c) costs $1.50?', 'a (b|c) costs $1.50?')).toBe(true)
    expect(finds('a (b|c) costs $1.50?', 'a b costs $1x50')).toBe(false)
  })

  it('sees through the colours of a terminal', () => {
    expect(
      finds("can't load [file]", "\u001B[31;1mcan't\u001B[0m load \u001B[4ma.png\u001B[0m"),
    ).toBe(true)
  })

  it('finds nothing in a sentence without a word of its own', () => {
    expect(finds('[message]', 'my secret')).toBe(false)
    expect(finds('', 'my secret')).toBe(false)
  })

  // The crate finds them by code of its own, and its tests read the same file.
  it('finds what the Rust client finds', () => {
    expect(cases.map(({ words, text }) => ({ words, text, found: finds(words, text) }))).toEqual(
      cases,
    )
  })

  // An expression that goes back over what it read would need hours for this one.
  it('is quick on a long line that nearly holds it, over and over', () => {
    expect(
      finds("can't find [name] in [file] of [folder]", "can't find x in ".repeat(200_000)),
    ).toBe(false)
  })
})
