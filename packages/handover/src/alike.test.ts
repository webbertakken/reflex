import { describe, expect, it } from 'vitest'
import { Alike } from './alike.ts'

const alike = (written: string, ...names: readonly string[]) =>
  Alike.to(written, names, (name) => [name])

describe('a name that comes near to what was written', () => {
  it.each([
    ['a letter that is missing', 'harbor', 'harbour'],
    ['two letters that changed places', 'frery', 'ferry'],
    ['capitals and dashes', 'Night-Tram', 'nighttram'],
    ['a piece of it', 'harb', 'harbour'],
    ['more than it', 'harbour-site', 'harbour'],
  ])('is one with %s', (_, written, name) => {
    expect(alike(written, 'lighthouse', name)).toEqual([name])
  })

  it.each([
    ['another word', 'anchor', 'harbour'],
    ['two letters that stand in many names', 'ar', 'harbour'],
    ['nothing at all', '--', 'harbour'],
  ])('is not %s', (_, written, name) => {
    expect(alike(written, name)).toEqual([])
  })

  it('stands before one that is further away', () => {
    expect(alike('trams', 'tramp', 'trams-at-night', 'trams')).toEqual([
      'trams',
      'tramp',
      'trams-at-night',
    ])
  })

  it('is found by any of its names', () => {
    const projects = [{ names: ['quay', 'The harbour'] }, { names: ['ferry'] }]

    expect(Alike.to('harbour', projects, ({ names }) => names)).toEqual([projects[0]])
  })
})
