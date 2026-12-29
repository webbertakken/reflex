import { describe, expect, it } from 'vitest'
import { StackPlace } from './stack-place.ts'

const HOME = '/home/ada/harbour'

describe('a row of a stack', () => {
  it('names a function, a file and a line', () => {
    expect(StackPlace.read('    at moor (src/berths.ts:41:7)', null)).toEqual({
      in: 'moor',
      file: 'src/berths.ts',
      line: 41,
      isOwn: true,
    })
  })

  it('may name no function, and may wait for something', () => {
    expect(StackPlace.read('at src/berths.ts:41:7', null)).toMatchObject({ in: null, line: 41 })
    expect(StackPlace.read('  at async moor (src/berths.ts:41)', null)).toMatchObject({
      in: 'moor',
    })
  })

  it.each(['no room', 'at the quay', '  at anchor (nowhere)', ''])('is no other row: %j', (row) => {
    expect(StackPlace.read(row, null)).toBeNull()
  })

  it.each([
    'node:internal/timers:12:3',
    'bun:main:12:3',
    'internal/process/task_queues:95:5',
    'node_modules/valibot/dist/index.js:1:2',
    '/srv/harbour/node_modules/valibot/dist/index.js:1:2',
    'https://harbour.example/assets/main.js:1:2',
  ])('is not of the makers in %s', (where) => {
    expect(StackPlace.read(`  at f (${where})`, null)?.isOwn).toBe(false)
  })

  it('is named from the folder of the code, once that was told', () => {
    expect(StackPlace.read(`  at moor (${HOME}/src/berths.ts:41:7)`, HOME)).toMatchObject({
      file: 'src/berths.ts',
      isOwn: true,
    })
  })

  it('is of others outside of that folder', () => {
    const outside = '  at f (/home/ada/harbour-old/src/berths.ts:41:7)'

    expect(StackPlace.read(outside, HOME)?.isOwn).toBe(false)
    expect(StackPlace.read(outside, null)?.isOwn).toBe(true)
    expect(StackPlace.read('  at f (src/berths.ts:41:7)', HOME)?.isOwn).toBe(true)
  })
})
