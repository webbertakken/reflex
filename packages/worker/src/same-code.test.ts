import type { Noted } from '@reflex/strangers'
import { describe, expect, it } from 'vitest'
import { SameCode, StillRenewing } from './same-code.ts'

/** An object that runs the former code until it was asked so many times, and a Worker that asks it. */
const asking = (timesFormer: number) => {
  const logged: Noted[] = []
  const did: string[] = []
  const clock = { now: 0 }
  let asks = 0
  const object = {
    ask: async (version: string, method: string, asked: readonly unknown[]) => {
      asks += 1
      const runs = asks > timesFormer ? 'new' : 'former'
      return SameCode.answer(object, runs, { version, method, asked })
    },
    boats: async (flag: string) => {
      did.push(`counts ${flag} boats`)
      return 'three boats'
    },
    take: async (text: string) => `took ${text}`,
  }
  const harbour = SameCode.asking(object, {
    version: 'new',
    ofAnyCode: ['take'],
    most: 7000,
    now: () => clock.now,
    wait: async (time) => {
      clock.now += time
    },
    note: (noted) => logged.push(noted),
  })
  return { harbour, logged, did, clock }
}

// docs/specs/003-system-architecture/architecture.md, "While a new version comes"
describe('an object that a Worker asks something', () => {
  it('says so when it has nothing of that name', async () => {
    await expect(
      SameCode.answer({}, 'new', { version: 'new', method: 'boats', asked: [] }),
    ).rejects.toThrow('nothing here is called boats')
  })

  it('answers at once when both run the same code', async () => {
    const { harbour, logged, did, clock } = asking(0)

    expect(await harbour.boats('red')).toBe('three boats')
    expect(did).toEqual(['counts red boats'])
    expect(clock.now).toBe(0)
    expect(logged).toEqual([])
  })

  it('is asked again until it runs the same code, and does nothing before that', async () => {
    const { harbour, logged, did } = asking(4)

    expect(await harbour.boats('red')).toBe('three boats')
    expect(did).toEqual(['counts red boats'])
    expect(logged).toEqual([
      {
        level: 'info',
        what: 'an object ran other code than the Worker, and was waited for',
        why: 'boats took 1500 ms',
      },
    ])
  })

  it('is given up for now when that takes longer than a page is waited for', async () => {
    const { harbour, logged, did } = asking(Infinity)

    await expect(harbour.boats('red')).rejects.toBeInstanceOf(StillRenewing)
    expect(did).toEqual([])
    expect(logged).toEqual([
      {
        level: 'warn',
        what: 'an object still runs other code than the Worker',
        why: 'boats waited 7500 ms: former, not new',
      },
    ])
  })

  it('takes a message whatever code it runs, for whoever sent that is gone', async () => {
    const { harbour, clock } = asking(Infinity)

    expect(await harbour.take('a visit')).toBe('took a visit')
    expect(clock.now).toBe(0)
  })
})
