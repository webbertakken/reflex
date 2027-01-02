import { memory } from '@reflex/ledger/memory'
import { describe, expect, it } from 'vitest'
import { MovedTo } from './moved-to.ts'

// docs/specs/003-system-architecture/architecture.md, "Where an object lives"
describe('where all went that an object kept', () => {
  it('is nowhere until it was moved, and that other object since', () => {
    const sql = memory()
    expect(MovedTo.read(sql)).toBeNull()

    MovedTo.write(sql, 'another')
    expect(MovedTo.read(sql)).toBe('another')
  })
})
