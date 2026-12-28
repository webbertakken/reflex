import { describe, expect, it } from 'vitest'
import { mapNamedIn, scriptsWithMaps } from './source-map.ts'

describe('the map that a script names', () => {
  it.each([
    ['ring()\n//# sourceMappingURL=9f2c.js.map', 'assets/9f2c.js.map'],
    ['ring()\n//# sourceMappingURL=9f2c.js.map\n', 'assets/9f2c.js.map'],
    ['ring()\n//@ sourceMappingURL=../maps/9f2c.js.map', 'maps/9f2c.js.map'],
    ['//# sourceMappingURL=/maps/a%20b.js.map?v=2', 'maps/a b.js.map'],
    ['ring()', null],
    ['say("//# sourceMappingURL=a.js.map");ring()', null],
    ['//# sourceMappingURL=data:application/json;base64,e30=', null],
    ['//# sourceMappingURL=https://harbour.example/a.js.map', null],
    ['//# sourceMappingURL=%', null],
  ])('of %j is %s', (script, map) => {
    expect(mapNamedIn('assets/bell.js', script)).toBe(map)
  })

  it('stands beside a script in a folder of any name', () => {
    expect(mapNamedIn('a#b/100%/[line].js', '//# sourceMappingURL=c.js.map')).toBe(
      'a#b/100%/c.js.map',
    )
  })
})

const scripts = (named: Readonly<Record<string, string | null>>) => new Map(Object.entries(named))

// docs/specs/007-problems/spots.md, "What the makers hand over"
describe('the scripts with maps in a folder', () => {
  it('are those that name one, and otherwise those that one is called after', () => {
    const named = scripts({ 'main.js': null, 'bell.js': '9f2c.js.map', 'plain.js': null })

    expect(scriptsWithMaps(named, ['9f2c.js.map', 'main.js.map', 'elsewhere.js.map'])).toEqual([
      { file: 'bell.js', map: '9f2c.js.map' },
      { file: 'main.js', map: 'main.js.map' },
      { file: 'elsewhere.js', map: 'elsewhere.js.map' },
    ])
  })

  it('may share one', () => {
    const named = scripts({ 'a.js': '9f2c.js.map', 'b.js': '9f2c.js.map' })

    expect(scriptsWithMaps(named, ['9f2c.js.map']).map(({ file }) => file)).toEqual([
      'a.js',
      'b.js',
    ])
  })

  it('go by the name of a map when the one that they name is not there', () => {
    expect(scriptsWithMaps(scripts({ 'a.js': 'gone.js.map' }), ['a.js.map'])).toEqual([
      { file: 'a.js', map: 'a.js.map' },
    ])
  })

  it('have the one that they name, also when another is called after them', () => {
    expect(scriptsWithMaps(scripts({ 'a.js': 'b.js.map' }), ['a.js.map', 'b.js.map'])).toEqual([
      { file: 'a.js', map: 'b.js.map' },
    ])
  })
})
