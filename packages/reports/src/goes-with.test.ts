import { describe, expect, it } from 'vitest'
import { GoesWith } from './goes-with.ts'

// docs/specs/016-reports/reports.md, "A report and its problem"
describe('what a report goes with', () => {
  it('is a problem or a report, however somebody writes it', () => {
    for (const problem of ['51', ' harbour/51 ', 'problem 51', 'mona/harbour/51'])
      expect(GoesWith.read(problem)).toEqual({ problem: 51 })
    for (const report of ['reports/12', 'report 12', 'Report 12', 'mona/harbour/reports/12'])
      expect(GoesWith.read(report)).toEqual({ report: 12 })
    for (const none of ['', 'harbour', '0', 'errors/7', '51/errors'])
      expect(GoesWith.read(none)).toBeNull()
  })

  it('has an address within its project', () => {
    expect(GoesWith.address({ problem: 51 })).toBe('51')
    expect(GoesWith.address({ report: 12 })).toBe('reports/12')
  })
})
