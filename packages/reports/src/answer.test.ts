import { describe, expect, it } from 'vitest'
import { Answer, type Stars } from './answer.ts'

const stars = (given: number, words: string | null = null): Stars => ({ given, words, at: 9 })

const done = { version: '1.4.3', out: 5, points: 2, stars: null }
const waiting = { ...done, out: null }
const declined = { version: null, out: 5, points: 0, stars: null }

const at = (answers: Parameters<typeof Answer.stands>[0], isInHand = false) =>
  Answer.stands(answers, isInHand)

describe('how a report stands', () => {
  it('is received until an agent has it', () => {
    expect([at([]), at([], true)]).toEqual(['received', 'looking'])
  })

  it('is looked at while its answer waits for its version', () => {
    expect([at([waiting]), at([done]), at([declined])]).toEqual(['looking', 'done', 'declined'])
  })

  it.each([
    [1, 'It still jumps.', 'back'],
    [2, 'It still jumps.', 'back'],
    [2, null, 'done'],
    [3, 'It could be faster.', 'done'],
    [5, 'Thank you.', 'done'],
  ])('with %i stars and the words %j is %s', (given, words, stands) => {
    expect(at([{ ...done, stars: stars(given, words) }])).toBe(stands)
  })

  it('comes back from an answer that said no as well', () => {
    expect(at([{ ...declined, stars: stars(1, 'But I need it.') }])).toBe('back')
  })

  it('goes by the last answer, and by the one before it until that is out', () => {
    const wasBad = { ...done, stars: stars(1, 'It still jumps.') }
    expect([at([wasBad, waiting]), at([wasBad, done])]).toEqual(['looking', 'done'])
  })
})

describe('whether a repair is settled', () => {
  it.each([
    [null, false],
    [stars(3), false],
    [stars(4), true],
    [stars(5, 'Thank you.'), true],
  ])('is said by its reporter alone: %j', (given, isSettled) => {
    expect(Answer.isSettled([{ ...done, stars: given }])).toBe(isSettled)
  })

  it('is not so without an answer', () => {
    expect(Answer.isSettled([])).toBe(false)
  })
})

describe('the points of a report', () => {
  it('count from the answer on', () => {
    expect([Answer.points([]), Answer.points([waiting]), Answer.points([done])]).toEqual([0, 0, 2])
  })

  it('go when the report comes back, and come again with the next answer', () => {
    const wasBad = { ...done, stars: stars(1, 'It still jumps.') }
    expect([Answer.points([wasBad]), Answer.points([wasBad, waiting])]).toEqual([0, 0])
    expect(Answer.points([wasBad, { ...done, points: 3 }])).toBe(3)
  })

  it('are none for what will not be done', () => {
    expect(Answer.points([declined])).toBe(0)
  })

  it('stay while more is said of what is done', () => {
    expect(Answer.points([done, waiting])).toBe(2)
  })
})
