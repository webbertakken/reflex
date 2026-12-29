import { describe, expect, it } from 'vitest'
import { measurements, using, type Answered } from './try-run.ts'

const at = 'http://localhost:8787'

// docs/specs/015-measurements/measurements.md, "How it comes in"
describe('what the makers measured', () => {
  const taken: Answered = [200, 'One round came, of one measurement.']

  it('goes to the project with the commit that it was measured at', async () => {
    const tool = using([taken])

    expect(await tool.reflex('measured', 'mona/harbour', 'round.json')).toBe(0)
    expect(tool.asked[0]?.url).toBe(`${at}/mona/harbour/rounds`)
    expect(await tool.asked[0]?.json()).toEqual([
      {
        commit: 'abcdef1',
        committed: '2026-12-08T21:14:03+01:00',
        nth: 417,
        pushed: true,
        at: '1970-01-01T00:00:00.000Z',
        by: 'hand',
        speed: 0.4,
        measurements,
      },
    ])
    expect(tool.said).toEqual(['One round came, of one measurement.'])
    expect(tool.complained).toEqual([])
  })

  it('warns where it counts for nothing, and goes all the same', async () => {
    const tool = using([taken])

    expect(await tool.reflex('measured', 'harbour', 'mine.json')).toBe(0)
    expect(tool.complained).toEqual([expect.stringContaining('counts for nothing')])
  })

  it('goes in parts when it is a long history', async () => {
    const tool = using([taken, taken])

    expect(await tool.reflex('measured', 'harbour', 'history.json')).toBe(0)
    expect(tool.asked).toHaveLength(2)
    expect(await tool.asked[1]?.json()).toEqual([
      {
        commit: 'abcdef1',
        committed: '2026-12-08T21:14:03+01:00',
        nth: 417,
        pushed: true,
        at: 'then',
      },
    ])
  })

  it('stops at the first part that is refused', async () => {
    const tool = using([[400, '0.at has to be a moment'], taken])

    expect(await tool.reflex('measured', 'harbour', 'history.json')).toBe(1)
    expect(tool.asked).toHaveLength(1)
    expect(tool.complained).toEqual(['0.at has to be a moment'])
  })

  it('may be piped in, and has to be a round', async () => {
    const tool = using([taken])

    expect(await tool.reflex('measured', 'harbour', '-')).toBe(1)
    expect(await tool.reflex('measured', 'harbour', 'gone.ts')).toBe(1)
    expect(await tool.reflex('measured', 'harbour', 'words.json')).toBe(1)
    expect(tool.complained).toEqual([
      expect.stringMatching(/^What is piped in cannot be read: SyntaxError/),
      'gone.ts cannot be read: Error: no such file',
      'A round is an object with measurements, or a list of such rounds.',
    ])
    expect(tool.asked).toEqual([])
  })

  it('needs a project and a file', async () => {
    const tool = using()

    expect(await tool.reflex('measured', 'harbour')).toBe(2)
    expect(await tool.reflex('measured', 'https://reflex.example/harbour', 'round.json')).toBe(2)
    expect(tool.complained[0]).toBe('Say of what: reflex measured harbour round.json.')
  })
})
