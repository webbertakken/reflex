import { describe, expect, it } from 'vitest'
import { PackedSpot } from './packed-spot.ts'
import { StackOfWorker } from './stack-of-worker.ts'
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

  it('are in the file that the site itself says, where it says one', () => {
    const stack = `Error
    at t (${tram}/@part?of=map:12:7)
    at t (${tram}/@part?of=../x:12:8)
    at t (${tram}/main.js?v=2:1:9)
    at t`
    const asked: string[] = []
    const fileOf = (address: string) => {
      asked.push(address)
      const part = /@part\?of=(.+)/.exec(address)?.[1]
      return part === undefined ? null : `parts/${part}.js`
    }

    expect(Stack.spotsIn(stack, 'Error', [`${tram}/`], fileOf)).toEqual([
      'parts/map.js:12:7',
      'main.js:1:9',
    ])
    expect(asked[0]).toBe(`${tram}/@part?of=map`)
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

describe('the spots in a stack of a Worker', () => {
  it('are files without a host, and never those of the runtime', () => {
    const stack = `Error: no seat for anna
    at Room.fetch (index.js:48213:17)
    at async Object.fetch (chunks/room-BX3k.mjs:12:7)
    at index.js:2:9
    at Object.fetch (file:///bundle/index.js:3:4)
    at read (file:///home/anna/index.js:5:6)
    at new Promise (<anonymous>)
    at fetch (node:internal/deps/undici:1:2)
    at get (cloudflare-internal:d1-api:60:11)
    at t (https://elsewhere.example/main.js:1:2)`

    expect(StackOfWorker.spotsIn(stack, 'Error: no seat for anna')).toEqual([
      'index.js:48213:17',
      'chunks/room-BX3k.mjs:12:7',
      'index.js:2:9',
      'index.js:3:4',
    ])
  })

  it('are never read from the words of the error', () => {
    const words = 'Error: no\n    at anna.js:1:2'

    expect(StackOfWorker.spotsIn(`${words}\n    at main.js:2:9`, words)).toEqual(['main.js:2:9'])
  })

  it('are read as well when the words changed after it was thrown', () => {
    expect(StackOfWorker.spotsIn('Error: a\n    at main.js:2:9', 'Error: b')).toEqual([
      'main.js:2:9',
    ])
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
