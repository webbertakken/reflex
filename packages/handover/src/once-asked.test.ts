import { describe, expect, it, vi } from 'vitest'
import { onceAsked } from './once-asked.ts'

describe('what is worked out once it is asked for', () => {
  it('is not before that, and never again', () => {
    const work = vi.fn<() => readonly string[]>(() => ['a boat'])
    const boats = onceAsked(work)

    expect(work).not.toHaveBeenCalled()
    expect(boats()).toEqual(['a boat'])
    expect(boats()).toBe(boats())
    expect(work).toHaveBeenCalledTimes(1)
  })
})
