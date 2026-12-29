import { describe, expect, it } from 'vitest'
import { painted } from './painted.ts'

const kinds = (file: string, row: string): string =>
  painted(file, row)
    .html.replaceAll(/<span class="(\w)\w*">(.*?)<\/span>/g, '$1[$2]')
    .replaceAll('&#39;', "'")

describe('a row of code', () => {
  it.each([
    ["const a = 'x' // why", "w[const] a = l['x'] c[// why]"],
    ['return 0x1f + n1', 'w[return] d[0x1f] + n1'],
    ['   * of a comment', 'c[   * of a comment]'],
    ['a /* b */ + 2 * c', 'a c[/* b */] + d[2] * c'],
    ["'it\\'s // no comment'", "l['it\\'s // no comment']"],
    ['constant.type_of', 'constant.type_of'],
    ['', ''],
  ])('is painted by what it is made of: %s', (row, expected) => {
    expect(kinds('src/a.ts', row)).toBe(expected)
  })

  it('has other comments in another language', () => {
    expect(kinds('a.py', 'x = y // 2 # half')).toBe('x = y // d[2] c[# half]')
    expect(kinds('a.ts', 'this.#berths')).toBe('w[this].#berths')
  })

  it('makes no tag of what stands in it', () => {
    expect(painted('a.ts', '<b>"<i>"</b>').html).toBe(
      '&lt;b&gt;<span class="literal">&quot;&lt;i&gt;&quot;</span>&lt;/b&gt;',
    )
  })
})
