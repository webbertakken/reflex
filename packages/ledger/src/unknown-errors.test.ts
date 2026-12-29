import type { Block } from '@reflex/spots'
import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const start = Date.parse('2026-12-01T00:00:00Z')

const vocabulary = {
  users: 'visits',
  steps: ['/', '/timetable'],
  platforms: ['chrome'],
  sentences: [{ words: "can't load [file]", owner: 'project' }],
}

/** A packed file of which each line comes from one of these files, in this order. */
const packedOf = (files: readonly string[]): Block => ({
  line: 1,
  column: 1,
  files,
  runs: files.map((_, nth) => [nth + 1, 1, nth, 40 + nth]),
})

const THEIRS = 'node_modules/react/index.js'

const open = (sql = memory()) => {
  const ledger = Ledger.open(sql, { atHome: false })
  ledger.publish(JSON.stringify(vocabulary), 0)
  const kept = ledger.kept()
  if (kept === null) throw new Error('nothing is kept')

  const packed = new Map<string, readonly string[]>()
  const clock = { now: start }
  const later = (time = MINUTE): number => (clock.now += time)

  /** Where in the packed code of a version this file is, or a place that no map tells. */
  const at = (version: string, file: string): string[] => [
    `main.js:${(packed.get(version) ?? []).indexOf(file) + 1 || 900}:7`,
  ]

  const visit = (
    version: string,
    errors: readonly object[] = [],
    runs = 1,
    place = 'browser',
  ): void => {
    const message = { place, version, by: 'person', runs, errors }
    const outcome = kept.take(JSON.stringify(message), later())
    if ('refused' in outcome) throw new Error(outcome.refused)
  }

  return {
    ...kept,
    visit,
    at,
    later,

    /** Hands over the source map of a version whose code comes from these files. */
    packs: (version: string, ...files: readonly string[]): void => {
      packed.set(version, files)
      kept.keepMap(version, 'main.js', { digest: files.join(), blocks: [packedOf(files)] }, later())
    },

    /** A visit that meets an unknown error in a file. */
    breaks: (version: string, file: string, step = '/'): void =>
      visit(version, [{ step, at: at(version, file) }]),

    /** An agent says that it repaired a problem. */
    repairs: (number: number, version: string): void => {
      kept.decide(number, 'repair', later())
      kept.act(number, { does: 'take', agent: 'mender-1' }, later())
      kept.act(number, { does: 'done', agent: 'mender-1', version }, later())
    },

    /** What there is of each problem: its step, its file, its errors and its state. */
    problems: () => {
      const all: unknown[] = []
      for (let number = 1; ; number++) {
        const problem = kept.problem(number)
        if (problem === null) return all
        all.push([problem.step, problem.file, problem.errors, problem.standing.state])
      }
    },
  }
}

/** Errors without a source map, and a repair in the first version that has one. */
const repairedBlind = () => {
  const ledger = open()
  for (let nth = 0; nth < 4; nth++) ledger.breaks('1.0.0', 'src/board.ts')
  ledger.repairs(1, '1.0.1')
  ledger.packs('1.0.1', 'src/board.ts', 'src/map.ts')
  return ledger
}

/** A problem of `src/board.ts`, repaired in a version whose code comes from these files. */
const repairedIn = (...files: readonly string[]) => {
  const ledger = open()
  ledger.packs('1.0.0', 'src/board.ts', 'src/map.ts')
  for (let nth = 0; nth < 4; nth++) ledger.breaks('1.0.0', 'src/board.ts')
  ledger.repairs(1, '1.0.1')
  ledger.packs('1.0.1', ...files)
  return ledger
}

// docs/specs/007-problems/problems.md, "Unknown errors of a browser"
describe('an unknown error of a browser', () => {
  it('is one problem for each file of the makers in its step, whatever the line and the version', () => {
    const { packs, breaks, problems } = open()
    packs('1.0.0', 'src/board.ts', 'src/map.ts')
    packs('1.0.1', 'src/new.ts', 'src/board.ts', 'src/map.ts')
    breaks('1.0.0', 'src/board.ts')
    breaks('1.0.0', 'src/map.ts')
    breaks('1.0.1', 'src/board.ts')
    breaks('1.0.1', 'src/board.ts', '/timetable')

    expect(problems()).toEqual([
      ['/', 'src/board.ts', 2, 'new'],
      ['/', 'src/map.ts', 1, 'new'],
      ['/timetable', 'src/board.ts', 1, 'new'],
    ])
  })

  it('is one problem for a step without a file that the makers wrote', () => {
    const { packs, breaks, visit, problems } = open()
    packs('1.0.0', THEIRS, 'src/board.ts')
    breaks('1.0.0', THEIRS)
    breaks('1.0.0', 'nowhere')
    breaks('0.9.0', 'src/board.ts')
    visit('1.0.0', [{ step: '/' }])

    expect(problems()).toEqual([['/', null, 4, 'new']])
  })

  it('is told apart by the file only when nothing is known of it', () => {
    const { packs, visit, at, problems } = open()
    packs('1.0.0', 'src/board.ts', 'src/map.ts')
    const words = "can't load [file]"
    visit('1.0.0', [{ step: '/', words, at: at('1.0.0', 'src/board.ts') }])
    visit('1.0.0', [{ step: '/', words, at: at('1.0.0', 'src/map.ts') }])

    expect(problems()).toEqual([['/', null, 2, 'new']])
  })

  it('counts once for a visit that meets the same file again, in one message or in two', () => {
    const { packs, visit, at, problems } = open()
    packs('1.0.0', 'src/board.ts', 'src/map.ts', 'src/board.ts')
    const [board, map] = [at('1.0.0', 'src/board.ts'), at('1.0.0', 'src/map.ts')]
    const boardAgain = ['main.js:3:7']
    visit('1.0.0', [
      { step: '/', at: board },
      { step: '/', at: boardAgain, earlier: [board] },
      { step: '/', at: map, earlier: [board, boardAgain] },
    ])
    visit('1.0.0', [{ step: '/', at: boardAgain, earlier: [board, map] }], 0)
    visit('1.0.0', [{ step: '/', at: board, earlier: [map] }], 0)

    expect(problems()).toEqual([
      ['/', 'src/board.ts', 2, 'new'],
      ['/', 'src/map.ts', 1, 'new'],
    ])
  })

  it('counts once for a visit where no source map tells the files apart', () => {
    const { visit, problems } = open()
    visit('1.0.0', [{ step: '/', at: ['main.js:1:7'] }])
    visit('1.0.0', [{ step: '/', at: ['main.js:2:7'], earlier: [['main.js:1:7']] }], 0)
    visit('1.0.0', [{ step: '/', at: ['main.js:3:7'], earlier: [[], ['main.js:2:7']] }], 0)

    expect(problems()).toEqual([['/', null, 1, 'new']])
  })

  it('is told apart in the packed code of a server as well, each as often as it came', () => {
    const { packs, visit, at, problems, repairs } = open()
    const breaks = (version: string, file: string, times?: number) =>
      visit(version, [{ step: '/', at: at(version, file), times }], 1, 'server')
    packs('1.0.0', 'src/room.ts', 'src/lobby.ts')
    breaks('1.0.0', 'src/room.ts', 40)
    breaks('1.0.0', 'src/lobby.ts')
    expect(problems()).toEqual([
      ['/', 'src/room.ts', 40, 'new'],
      ['/', 'src/lobby.ts', 1, 'new'],
    ])

    repairs(1, '1.0.1')
    packs('1.0.1', 'src/hall.ts', 'src/lobby.ts')
    breaks('1.0.1', 'src/hall.ts')
    expect(problems()[0]).toEqual(['/', 'src/hall.ts', 41, 'back'])
  })

  it('can be found by its file', () => {
    const { packs, breaks, find, later } = open()
    packs('1.0.0', 'src/board.ts', 'src/map.ts')
    breaks('1.0.0', 'src/board.ts')
    breaks('1.0.0', 'src/map.ts')

    expect(find(['map.ts'], later(), 9).problems.first.map(({ number }) => number)).toEqual([2])
  })
})

// The same, "Before the file was known"
describe('a problem from before its file was known', () => {
  it('keeps its errors, while the next ones go to the problems of their files', () => {
    const { packs, breaks, problems } = open()
    breaks('1.0.0', 'src/board.ts')
    packs('1.0.0', 'src/board.ts')
    breaks('1.0.0', 'src/board.ts')

    expect(problems()).toEqual([
      ['/', null, 1, 'new'],
      ['/', 'src/board.ts', 1, 'new'],
    ])
  })

  it('comes back by the first error of its step, whatever file that names, and by no more', () => {
    const { breaks, problems, problem } = repairedBlind()
    breaks('1.0.1', 'src/map.ts')
    breaks('1.0.1', 'src/map.ts')

    expect(problems()).toEqual([
      ['/', null, 5, 'back'],
      ['/', 'src/map.ts', 1, 'new'],
    ])
    expect(problem(1)?.spots.map(({ file }) => file)).toEqual(['src/map.ts'])
  })

  it('comes back once when a visit meets two files at once', () => {
    const { visit, at, problems } = repairedBlind()
    visit('1.0.1', [
      { step: '/', at: at('1.0.1', 'src/map.ts') },
      { step: '/', at: at('1.0.1', 'src/board.ts'), earlier: [at('1.0.1', 'src/map.ts')] },
    ])

    expect(problems()).toEqual([
      ['/', null, 5, 'back'],
      ['/', 'src/board.ts', 1, 'new'],
    ])
  })

  it('comes back after it was found proven as well', () => {
    const { visit, breaks, problems } = repairedBlind()
    for (let nth = 0; nth < 9; nth++) visit('1.0.1')
    expect(problems()).toEqual([['/', null, 4, 'proven']])
    breaks('1.0.1', 'src/map.ts')

    expect(problems()).toEqual([['/', null, 5, 'back']])
  })

  it('is not held against by another step, an older version, or a file with a problem already', () => {
    const { packs, breaks, repairs, problems } = open()
    breaks('0.9.0', 'src/board.ts')
    packs('1.0.0', 'src/board.ts', 'src/map.ts', 'src/clock.ts')
    breaks('1.0.0', 'src/board.ts')
    breaks('0.9.0', 'src/board.ts')
    repairs(1, '1.0.1')
    packs('1.0.1', 'src/board.ts', 'src/map.ts')
    breaks('1.0.1', 'src/map.ts', '/timetable')
    breaks('1.0.0', 'src/clock.ts')
    breaks('1.0.1', 'src/board.ts')

    expect(problems()).toEqual([
      ['/', null, 2, 'being proven'],
      ['/', 'src/board.ts', 2, 'new'],
      ['/timetable', 'src/map.ts', 1, 'new'],
      ['/', 'src/clock.ts', 1, 'new'],
    ])
  })

  it('may be of any file for as long as one of its errors was of a file that the makers wrote', () => {
    const { packs, breaks, repairs, problems } = repairedBlind()
    breaks('1.0.1', 'src/map.ts')
    packs('1.0.0', THEIRS)
    breaks('1.0.0', THEIRS)
    repairs(1, '1.0.2')
    packs('1.0.2', 'src/clock.ts')
    breaks('1.0.2', 'src/clock.ts')

    expect(problems()).toEqual([['/', null, 7, 'back']])
  })

  it('is judged by itself when every version of its errors had a source map', () => {
    const { packs, breaks, visit, repairs, problems } = open()
    packs('1.0.0', THEIRS, 'src/map.ts')
    for (let nth = 0; nth < 4; nth++) breaks('1.0.0', THEIRS)
    repairs(1, '1.0.1')
    packs('1.0.1', THEIRS, 'src/map.ts')
    breaks('1.0.1', 'src/map.ts')
    for (let nth = 0; nth < 9; nth++) visit('1.0.1')

    expect(problems()).toEqual([
      ['/', null, 4, 'proven'],
      ['/', 'src/map.ts', 1, 'new'],
    ])
  })
})

// The same, "When a file gets another name"
describe('a problem whose file got another name', () => {
  it('comes back, and goes on under the new name', () => {
    const { breaks, problems } = repairedIn('src/plan.ts', 'src/map.ts')
    breaks('1.0.1', 'src/plan.ts')
    breaks('1.0.1', 'src/plan.ts')

    expect(problems()).toEqual([['/', 'src/plan.ts', 6, 'back']])
  })

  it('stays as it is when the old file is still there, or the other one was there before', () => {
    const { breaks, packs, problems } = repairedIn('src/board.ts', 'src/plan.ts')
    breaks('1.0.1', 'src/plan.ts')
    packs('1.0.2', 'src/map.ts')
    breaks('1.0.2', 'src/map.ts')

    expect(problems()).toEqual([
      ['/', 'src/board.ts', 4, 'being proven'],
      ['/', 'src/plan.ts', 1, 'new'],
      ['/', 'src/map.ts', 1, 'new'],
    ])
  })

  it('stays as it is when no source map ever had the old file, as of a server that runs from its source', () => {
    const { visit, packs, repairs, problems } = open()
    const breaksAt = (version: string, file: string): void =>
      visit(version, [{ step: '/', at: [`${file}:12:3`] }], 1, 'server')
    packs('1.0.0', 'src/map.ts')
    for (let nth = 0; nth < 4; nth++) breaksAt('1.0.0', 'server/seats.ts')
    repairs(1, '1.0.1')
    packs('1.0.1', 'src/map.ts')
    breaksAt('1.0.1', 'server/orders.ts')

    expect(problems()).toEqual([
      ['/', 'server/seats.ts', 4, 'being proven'],
      ['/', 'server/orders.ts', 1, 'new'],
    ])
  })

  it('stays as it is when the other one was there in one of the versions before', () => {
    const { breaks, packs, problems } = repairedIn('src/plan.ts', 'src/map.ts')
    packs('0.9.0', 'src/board.ts')
    breaks('0.9.0', 'src/board.ts')
    breaks('1.0.1', 'src/map.ts')

    expect(problems()).toEqual([
      ['/', 'src/board.ts', 5, 'being proven'],
      ['/', 'src/map.ts', 1, 'new'],
    ])
  })

  it('stays as it is when nothing tells in which file an error arose', () => {
    const { breaks, problems } = repairedIn('src/plan.ts')
    breaks('1.0.1', 'nowhere')

    expect(problems()).toEqual([
      ['/', 'src/board.ts', 4, 'being proven'],
      ['/', null, 1, 'new'],
    ])
  })

  it('is another one once no source map of before the repair is kept', () => {
    const { breaks, sweep, later, packs, problems } = repairedIn('src/plan.ts')
    sweep(later(31 * DAY))
    packs('1.0.1', 'src/plan.ts')
    breaks('1.0.1', 'src/plan.ts')

    expect(problems()).toEqual([
      ['/', 'src/board.ts', 4, 'being proven'],
      ['/', 'src/plan.ts', 1, 'new'],
    ])
  })

  it('is the one with the same name in another folder, or else the one repaired last', () => {
    const ledger = open()
    ledger.packs('1.0.0', 'src/board.ts', 'src/map.ts', 'src/clock.ts')
    for (const file of ['src/board.ts', 'src/map.ts', 'src/clock.ts']) ledger.breaks('1.0.0', file)
    for (const number of [1, 2, 3]) ledger.repairs(number, '1.0.1')
    ledger.packs('1.0.1', 'app/board.ts', 'app/plan.ts')
    ledger.breaks('1.0.1', 'app/board.ts')
    ledger.breaks('1.0.1', 'app/plan.ts')

    expect(ledger.problems()).toEqual([
      ['/', 'app/board.ts', 2, 'back'],
      ['/', 'src/map.ts', 1, 'being proven'],
      ['/', 'app/plan.ts', 2, 'back'],
    ])
  })
})
