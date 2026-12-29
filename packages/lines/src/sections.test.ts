import { describe, expect, it } from 'vitest'
import { Sections } from './sections.ts'

const of = (rows: readonly string[], folders: readonly string[] = []) =>
  Sections.of(rows.join('\n'), folders)

describe('a line that is read as what it is', () => {
  it('is its rows, without empty ones around them', () => {
    expect(of(['', 'no room', '', '  at quay 7', ''])).toEqual([
      { is: 'said', rows: ['no room', '', '  at quay 7'] },
    ])
    expect(of([''])).toEqual([])
  })

  it('is a message and its stack, whose places of others stand together', () => {
    const stack = [
      'TypeError: no berth',
      '    at moor (/home/ada/harbour/src/berths.ts:41:7)',
      '    at next (/home/ada/harbour/node_modules/router/index.js:9:1)',
      '    at async Promise.all (index 0)',
      '    at node:internal/process/task_queues:95:5',
      '    at /home/ada/harbour/src/main.ts:3:1',
      '    at /home/ada/harbour/src/main.ts:9:1',
    ]
    const [said, places] = of(stack, ['/home/ada/harbour'])

    expect(said).toEqual({ is: 'said', rows: ['TypeError: no berth'] })
    expect(places).toEqual({
      is: 'stack',
      runs: [
        {
          isOwn: true,
          places: [
            {
              in: 'moor',
              folder: '/home/ada/harbour',
              file: 'src/berths.ts',
              line: 41,
              isOwn: true,
              code: [],
            },
          ],
        },
        {
          isOwn: false,
          rows: [
            'at next (/home/ada/harbour/node_modules/router/index.js:9:1)',
            'at async Promise.all (index 0)',
            'at node:internal/process/task_queues:95:5',
          ],
        },
        {
          isOwn: true,
          places: [
            {
              in: null,
              folder: '/home/ada/harbour',
              file: 'src/main.ts',
              line: 3,
              isOwn: true,
              code: [],
            },
            {
              in: null,
              folder: '/home/ada/harbour',
              file: 'src/main.ts',
              line: 9,
              isOwn: true,
              code: [],
            },
          ],
        },
      ],
    })
  })

  it('shows the code of a place, when that came with it', () => {
    const code = {
      file: '/code/src/berths.ts',
      line: 41,
      first: 40,
      rows: ['const moor = () => {', '  x()'],
    }
    const stack = 'Error: x\n    at moor (/code/src/berths.ts:41:7)\n    at src/main.ts:3:1'

    expect(Sections.of(stack, ['/code'], [code])[1]).toMatchObject({
      runs: [
        {
          places: [
            {
              file: 'src/berths.ts',
              code: [
                { number: 40, text: 'const moor = () => {', isMarked: false },
                { number: 41, text: '  x()', isMarked: true },
              ],
            },
            { file: 'src/main.ts', code: [] },
          ],
        },
      ],
    })
  })

  it('goes on in words after a stack, and "at" alone makes none', () => {
    expect(of(['at last', '  at moor (berths.ts:4:1)', '', 'Caused by: tide'])).toMatchObject([
      { is: 'said', rows: ['at last'] },
      { is: 'stack' },
      { is: 'said', rows: ['Caused by: tide'] },
    ])
  })

  it('is the report of a crash by its first row', () => {
    const report = [
      'Bun v1.3.13 (bf2e2cec) Linux x64',
      'CPU: sse42 avx',
      'panic(main thread): Segmentation fault at address 0x386',
      'oh no',
    ]

    expect(of(report)).toEqual([
      {
        is: 'crash',
        said: 'panic(main thread): Segmentation fault at address 0x386',
        version: 'Bun 1.3.13',
        platform: 'Linux x64',
        rest: ['CPU: sse42 avx', 'oh no'],
      },
    ])
    expect(of(['Bun v1.3.13 (bf2e2cec) Linux x64', 'gone'])).toMatchObject([
      { is: 'crash', said: 'Bun v1.3.13 (bf2e2cec) Linux x64', rest: ['gone'] },
    ])
  })

  it('is the log of a call, with its code and its stack', () => {
    const failed = [
      'Error: locator.click: Test timeout of 30000ms exceeded.',
      'Call log:',
      "  - waiting for locator('.quay')",
      '    - locator resolved to <div>',
      '',
      '  702 |   // Moor, and read where.',
      "> 704 |   await quay.getByRole('button').click()",
      '      |              ^',
      '    at /tmp/harbour/e2e/quay.spec.ts:704:14',
    ]

    expect(of(failed)).toMatchObject([
      { is: 'said', rows: [failed[0]] },
      { is: 'steps', steps: ["waiting for locator('.quay')", 'locator resolved to <div>'] },
      {
        is: 'code',
        rows: [
          { number: 702, text: '  // Moor, and read where.', isMarked: false },
          { number: 704, text: "  await quay.getByRole('button').click()", isMarked: true },
        ],
      },
      { is: 'stack' },
    ])
  })

  it('has no steps without a log of a call before them', () => {
    expect(of(['ships:', '  - Ada', '   |  ^'])).toEqual([
      { is: 'said', rows: ['ships:', '  - Ada', '   |  ^'] },
    ])
    expect(of(['Call log:'])).toEqual([])
  })
})
