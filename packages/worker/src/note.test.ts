import { afterEach, describe, expect, it, vi } from 'vitest'
import { note } from './note.ts'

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
