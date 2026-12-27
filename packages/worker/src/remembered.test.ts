import { describe, expect, it } from 'vitest'
import { Remembered } from './remembered.ts'

/** What remembers at most two things, and what it was asked to find. */
const remembering = () => {
  const [clock, found]: [{ now: number }, string[]] = [{ now: 0 }, []]
  const remembered = Remembered.of<string>(() => clock.now, 2)
  const recall = (name: string, is: string | null = `the ${name}`) =>
    remembered.recall(name, async () => {
      found.push(name)
      return is
    })
  return { clock, found, recall }
}

describe('what is remembered', () => {
  it('is found once a minute', async () => {
    const { clock, found, recall } = remembering()

    expect(await recall('harbour')).toBe('the harbour')
    clock.now = 59_999
    expect(await recall('harbour', 'another')).toBe('the harbour')
    clock.now = 60_000
    expect(await recall('harbour', 'another')).toBe('another')
    expect(found).toEqual(['harbour', 'harbour'])
  })

  it('is never that there is nothing', async () => {
    const { recall } = remembering()

    expect(await recall('harbour', null)).toBeNull()
    expect(await recall('harbour')).toBe('the harbour')
  })

  it('takes no more room than it has: whatever came first goes first', async () => {
    const { found, recall } = remembering()
    for (const name of ['harbour', 'tram', 'ferry', 'tram', 'ferry', 'harbour']) await recall(name)

    expect(found).toEqual(['harbour', 'tram', 'ferry', 'harbour'])
  })
})
