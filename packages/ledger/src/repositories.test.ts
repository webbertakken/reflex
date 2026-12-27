import { describe, expect, it } from 'vitest'
import { memory } from './memory.ts'
import { Repositories } from './repositories.ts'
import { Schema } from './schema.ts'
import { Column } from './sql.ts'

const OCTOBER = 24_321

const open = (ways: { [way: string]: number }) => {
  const sql = memory()
  Schema.create(sql)
  const repositories = Repositories.in(sql, ways)

  return {
    use: (numbers: number[], month: number, way = 'action') => {
      for (const number of numbers) repositories.add({ number, way, folders: [] }, month)
    },
    /** How many places the tally of a month has for each way in, and for all together. */
    places: (month: number) =>
      sql
        .run('SELECT way, length(seen) * 8 AS places FROM tallies WHERE month = ?', month)
        .map((row) => `${Column.text(row, 'way') || 'all'}: ${Column.number(row, 'places')}`),
  }
}

/** Numbers that each have a place of their own. */
const numbers = (count: number) => Array.from({ length: count }, (_, index) => index + 1)

// counting.md, "A small crowd": a number hides a repository only among many others.
describe('the places of a tally', () => {
  it('suit the crowd that is expected by each way in, for as long as there was no month before', () => {
    const repositories = open({ terminal: 200, action: 1000 })
    repositories.use([1], OCTOBER)
    repositories.use([1], OCTOBER, 'terminal')

    expect(repositories.places(OCTOBER)).toEqual(['all: 2048', 'action: 2048', 'terminal: 512'])
  })

  it('stay the same for a month, and then suit the crowd that came', () => {
    const repositories = open({ terminal: 200, action: 1000 })
    repositories.use(numbers(40), OCTOBER)
    repositories.use([1], OCTOBER + 1)
    repositories.use([1], OCTOBER + 1, 'terminal')

    expect(repositories.places(OCTOBER)).toEqual(['all: 2048', 'action: 2048'])
    expect(repositories.places(OCTOBER + 1)).toEqual(['all: 64', 'action: 64', 'terminal: 512'])
  })

  it('suit what is expected again after a month in which nobody came', () => {
    const repositories = open({ action: 1000 })
    repositories.use(numbers(40), OCTOBER)
    repositories.use([1], OCTOBER + 2)

    expect(repositories.places(OCTOBER + 2)).toEqual(['all: 2048', 'action: 2048'])
  })
})
