import { describe, expect, it } from 'vitest'
import { PackedSpot } from './packed-spot.ts'
import { Stack } from './stack.ts'

const tram = 'https://tram.example'

const spotsIn = (stack: string, words = "Error: can't load holiday.png") =>
  Stack.spotsIn(stack, words, [`${tram}/`])

describe('the spots in a stack', () => {
  it('are read as Chrome writes them', () => {
    const stack = `Error: can't load holiday.png
    at t (${tram}/assets/main-BX3k.js:1:20480)
    at async Promise.all (index 0)
    at async n.load (${tram}/assets/ticket.mjs?v=4#x:12:7)
    at new Board (${tram}/@fs/board.js:3:1)
    at ${tram}/main.js:2:9`

    expect(spotsIn(stack)).toEqual([
      'assets/main-BX3k.js:1:20480',
      'assets/ticket.mjs:12:7',
      '@fs/board.js:3:1',
      'main.js:2:9',
    ])
  })

  it('are read as Firefox and Safari write them', () => {
    const stack = `t@${tram}/assets/main-BX3k.js:1:20480
async*n@${tram}/assets/ticket.js:12:7
@${tram}/main.js:2:9
[native code]
`

    expect(spotsIn(stack)).toEqual([
      'assets/main-BX3k.js:1:20480',
      'assets/ticket.js:12:7',
      'main.js:2:9',
    ])
  })

  it('begin after the address below which the scripts lie, wherever that is', () => {
    const folders = ['https://files.example/tram/', `${tram}/x/files/`, `${tram}/`]
    const stack = `Error
    at t (https://files.example/tram/assets/main.js:1:20480)
    at t (https://files.example/ferry/main.js:1:2)
    at t (${tram}/x/files/assets/main.js:3:4)
    at t (${tram}/assets/own.js:5:6)`

    expect(Stack.spotsIn(stack, 'Error', folders)).toEqual([
      'assets/main.js:1:20480',
      'assets/main.js:3:4',
      'assets/own.js:5:6',
    ])
  })

  it('are ten at most, and those that were called last', () => {
    const stack = Array.from({ length: 12 }, (_, nth) => `f@${tram}/main.js:${nth + 1}:1`)

    expect(spotsIn(stack.join('\n'))).toHaveLength(10)
    expect(spotsIn(stack.join('\n'))[0]).toBe('main.js:1:1')
  })

  it.each([
    ['of another host', 'at f (https://elsewhere.example/main.js:1:2)'],
    ['of a host that begins the same', `at f (${tram}.elsewhere.example/main.js:1:2)`],
    ['of an extension', 'at f (chrome-extension://abc/main.js:1:2)'],
    ['of the page itself', `at ${tram}/travellers/anna:12:5`],
    ['without a column', `at ${tram}/main.js:12`],
  ])('are none %s', (_, line) => {
    expect(spotsIn(`Error\n    ${line}`)).toEqual([])
  })

  it('are never read from the words of the error', () => {
    const words = `Error: no\n    at ${tram}/anna.js:1:2`

    expect(spotsIn(`${words}\n    at ${tram}/main.js:2:9`, words)).toEqual(['main.js:2:9'])
    expect(spotsIn(`Error: see ${tram}/anna.js:1:2`)).toEqual([])
  })
})

describe('a packed spot', () => {
  it('is a script, a line and a column', () => {
    expect(PackedSpot.read('assets/main-BX3k.js:1:20480')).toEqual({
      file: 'assets/main-BX3k.js',
      line: 1,
      column: 20_480,
    })
  })

  it.each([
    'main.js',
    'main.js:1',
    'main.css:1:2',
    '/main.js:1:2',
    '../main.js:1:2',
    'a word of anna.js:1:2',
    `${'a'.repeat(200)}.js:1:2`,
    'main.js:1:2\n',
  ])('is not %j', (text) => {
    expect(PackedSpot.read(text)).toBeNull()
  })

  it.each([
    ['assets/main.cjs', true],
    ['assets/main.js:1', false],
    ['a/../main.js', false],
    ['main.js/', false],
  ])('is in a file such as %s: %s', (path, isFile) => {
    expect(PackedSpot.isFile(path)).toBe(isFile)
  })
})
