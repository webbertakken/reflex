import { describe, expect, it } from 'vitest'
import { CodeAround } from './code-around.ts'

const at = (file: string, line: number, ...rows: readonly string[]): CodeAround => ({
  file,
  line,
  first: line,
  rows: rows.length === 0 ? ['x()'] : rows,
})

describe('the code around a place', () => {
  it('is kept without a secret', () => {
    const sent = at('src/a.ts', 3, "const token = 'abcdef'", 'go()')

    expect(CodeAround.withoutSecrets(sent)).toEqual({
      file: 'src/a.ts',
      line: 3,
      first: 3,
      rows: ["const token = '<redacted>'", 'go()'],
    })
  })

  it('has another number as soon as anything of it is another', () => {
    const some = [at('a.ts', 1), at('b.ts', 1), at('a.ts', 2), at('a.ts', 1, 'y()'), at('a.ts', 1)]
    const later = { ...at('a.ts', 1), first: 0 }

    expect(new Set([...some, later].map(CodeAround.key)).size).toBe(5)
  })

  it('goes with the lines that name that place, of the makers alone', () => {
    const [own, other, unnamed] = [
      at('src/a.ts', 3),
      at('node_modules/b/b.js', 9),
      at('src/a.ts', 4),
    ]
    const line =
      'Error\n  at x (node_modules/b/b.js:9:1)\n  at y (src/a.ts:3:1)\n  at z (src/a.ts:3:9)'

    expect(CodeAround.ofLine(line, [], [own, other, unnamed])).toEqual([own])
    expect(CodeAround.ofLine('  at /code/a.ts:3:1', ['/code'], [at('/code/a.ts', 3)])).toHaveLength(
      1,
    )
    expect(CodeAround.ofLine('  at /code/a.ts:3:1', ['/code'], [at('a.ts', 3)])).toHaveLength(1)
    expect(CodeAround.ofLine('no place', [], [own])).toEqual([])
    expect(CodeAround.ofLine(line, [], [])).toEqual([])
  })

  it('is of the first five places of a line', () => {
    const all = [1, 2, 3, 4, 5, 6].map((line) => at('a.ts', line))
    const line = all.map((one) => `  at a.ts:${one.line}:1`).join('\n')

    expect(CodeAround.ofLine(line, [], all)).toEqual(all.slice(0, 5))
  })
})
