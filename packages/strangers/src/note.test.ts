import { afterEach, describe, expect, it, vi } from 'vitest'
import { note, noteWith } from './note.ts'
import { PerMinute } from './per-minute.ts'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('what Reflex writes down about itself', () => {
  it.each(['info', 'warn', 'error'] as const)('is one line of JSON, as %s', (level) => {
    const written = vi.spyOn(console, level).mockImplementation(() => {})
    note({ level, what: 'a message was refused', product: 'harbour' })

    expect(written.mock.calls).toEqual([['{"what":"a message was refused","product":"harbour"}']])
  })
})

describe('what happens often within a minute', () => {
  it('takes ever fewer lines, which tell how many times it was', () => {
    const written = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const often = noteWith(PerMinute.count(() => 0).timesOf)
    for (let nth = 0; nth < 1500; nth++) often({ level: 'warn', what: 'a message was refused' })

    const lines = written.mock.calls.map(([line]): unknown => JSON.parse(String(line)))
    expect(lines).toHaveLength(12)
    expect(lines[8]).toEqual({ what: 'a message was refused' })
    expect(lines.slice(9)).toMatchObject([{ times: 10 }, { times: 100 }, { times: 1000 }])
  })

  it('is written down each time when somebody is named', () => {
    const written = vi.spyOn(console, 'info').mockImplementation(() => {})
    const often = noteWith(PerMinute.count(() => 0).timesOf)
    for (let nth = 0; nth < 30; nth++) often({ level: 'info', what: 'a choice', who: nth })

    expect(written).toHaveBeenCalledTimes(30)
    expect(written).toHaveBeenLastCalledWith('{"what":"a choice","who":29}')
  })

  it('leaves no line out of anything else, or of another product', () => {
    const written = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const often = noteWith(PerMinute.count(() => 0).timesOf)
    for (let nth = 0; nth < 11; nth++) often({ level: 'warn', what: 'one', product: 'harbour' })
    often({ level: 'warn', what: 'one', product: 'tram' })
    often({ level: 'warn', what: 'two', product: 'harbour' })

    expect(written).toHaveBeenCalledTimes(12)
  })
})
