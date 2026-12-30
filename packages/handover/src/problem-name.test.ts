import type { AboutProblem } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { ProblemName } from './problem-name.ts'
import { Wording } from './wording.ts'

const nameOf = (about: Partial<AboutProblem>): string =>
  Wording.text(
    ProblemName.of({
      place: 'server',
      step: '/',
      called: null,
      harm: null,
      file: null,
      sentence: null,
      ...about,
    }),
  )

const says = (words: string, means?: string): Pick<AboutProblem, 'sentence'> => ({
  sentence: { words, owner: 'project', ...(means === undefined ? {} : { means }) },
})

const gone = says('Loading chunk [number] failed', 'A piece of a page did not load.')

// docs/specs/007-problems/problems.md, "What it is called"
describe('what a problem is called', () => {
  it.each([
    ['/fares/the-price-of-a-day', 'on "The price of a day"'],
    ['/fares', 'on "Fares"'],
    ['/', 'on the home page'],
  ])('says on which page of a site it came: %s', (step, where) => {
    expect(nameOf({ ...gone, place: 'browser', step })).toBe(
      `A piece of a page did not load ${where}.`,
    )
  })

  it.each([
    ['/relay/webhook', 'in "relay webhook"'],
    ['/orders/[order]/bill', 'in "orders bill"'],
    ['/', 'at the server'],
  ])('says at what a server was: %s', (step, where) => {
    expect(nameOf({ step })).toBe(`Something went wrong ${where}.`)
  })

  it('says it in the words of the makers, where they have some', () => {
    const step = '/object/Room'

    expect(nameOf({ step, called: 'a room where people play' })).toBe(
      'Something went wrong in a room where people play.',
    )
    expect(nameOf({ ...gone, place: 'browser', step, called: 'Fares of a day' })).toBe(
      'A piece of a page did not load on "Fares of a day".',
    )
  })

  it('is what somebody lost there, or that nobody noticed, of an error that nobody knows', () => {
    const room = { step: '/object/Room', called: 'a room where people play' }
    const harm = 'could not get into a room'
    const unnoticed = 'nobody noticed, for the round after it did the same'

    expect(nameOf({ ...room, harm })).toBe('Somebody could not get into a room.')
    expect(nameOf({ ...room, harm, file: 'src/room.ts' })).toBe(
      'Somebody could not get into a room, by an error in src/room.ts.',
    )
    expect(nameOf({ ...room, harm: unnoticed })).toBe(
      'Nobody noticed, for the round after it did the same.',
    )
    expect(nameOf({ ...room, ...gone, harm })).toBe(
      'A piece of a page did not load in a room where people play.',
    )
    expect(ProblemName.what({ harm, sentence: null })).toBe('Somebody could not get into a room')
  })

  it('leaves the stage of a tool to what the sentence means, and names it when nothing is known', () => {
    const at = { place: 'machine', step: 'unpack' } as const

    expect(nameOf({ ...at, ...says('no space left', 'The disk is full.') })).toBe(
      'The disk is full.',
    )
    expect(nameOf({ ...at, ...says("can't load [file]") })).toBe("Can't load [file].")
    expect(nameOf(at)).toBe('Something went wrong in the step "unpack".')
  })

  it('makes a sentence of the name of a log line', () => {
    expect(nameOf({ step: '/automation', ...says('worker.seam.call_failed') })).toBe(
      'Worker seam call failed in "automation".',
    )
  })

  it('writes a name as people write it', () => {
    const failed = says('github.call.failed')

    expect(nameOf({ step: '/api/activity', ...failed })).toBe(
      'GitHub call failed in "API activity".',
    )
  })

  it('says the place first where the meaning has a second clause', () => {
    const drawn = says('Error #418', 'The page differs, so it is drawn again.')

    expect(nameOf({ ...drawn, place: 'browser', step: '/fares' })).toBe(
      'On "Fares": The page differs, so it is drawn again.',
    )
  })

  it('says no place twice, unless its makers gave it a name', () => {
    const failed = { step: '/plugin/mail', ...says('plugin.mail.send.failed') }

    expect(nameOf(failed)).toBe('Plugin mail send failed.')
    expect(nameOf({ ...failed, called: 'the post room' })).toBe(
      'Plugin mail send failed in the post room.',
    )
  })

  it('leaves out which part of a program says it', () => {
    expect(nameOf({ step: '/desk', ...says('session: The guest did not answer.') })).toBe(
      'The guest did not answer in "desk".',
    )
    expect(nameOf({ step: '/desk', ...says('file not found: [file]') })).toBe(
      'File not found: [file] in "desk".',
    )
  })

  it('names the file of the makers from which an error came that nobody knows', () => {
    const about = { step: '/relay', file: 'src/routes.ts' }

    expect(nameOf(about)).toBe('Something went wrong in "relay", from src/routes.ts.')
  })

  it('is the budget that something is over, of what is measured', () => {
    const at = { place: 'measured', step: 'Dragging a shape' } as const

    expect(nameOf({ ...at, ...says('drag', 'Dragging takes twice its budget.') })).toBe(
      'Dragging takes twice its budget.',
    )
    expect(nameOf(at)).toBe('Dragging a shape is over its budget.')
  })
})
