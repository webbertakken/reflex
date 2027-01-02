import { expect, it } from 'vitest'
import { mona, open, visit, vocabulary } from './try-door.ts'

const inBrowser = { accept: 'text/html' }

// docs/specs/003-system-architecture/architecture.md, "One Worker": most of Reflex is only read for what is no message.
it('hears a message with what is there as it starts, unless a person reads what became of it', async () => {
  const { post, put, timesAsked } = open()
  await put(vocabulary)
  const needsMore = async (ask: () => Promise<readonly [number, string]>) => {
    const before = timesAsked()
    const [status] = await ask()
    return [status, timesAsked() > before]
  }

  expect([
    await needsMore(() => post(visit)),
    await needsMore(() => post(visit, mona)),
    await needsMore(() => post('not a message')),
    await needsMore(() => post(visit, {}, 'nowhere')),
    await needsMore(() => post(visit, inBrowser)),
    await needsMore(() => post(visit, { ...inBrowser, origin: 'https://elsewhere.example' })),
    await needsMore(() => put(vocabulary)),
  ]).toEqual([
    [204, false],
    [204, false],
    [400, false],
    [404, false],
    [204, false],
    [403, true],
    [204, true],
  ])
})
