import { expect, it, onTestFinished, vi } from 'vitest'
import { mona, open, visit } from './try-door.ts'

const person = { ...mona, accept: 'text/html' }

it('goes through the styles for the first page alone, and never for a message', async () => {
  const digest = vi.spyOn(crypto.subtle, 'digest')
  onTestFinished(() => digest.mockRestore())
  /** How many digests this takes but those of the keys that are shown, which are short. */
  const worksOut = async (work: () => unknown): Promise<number> => {
    digest.mockClear()
    await work()
    return digest.mock.calls.filter(([, bytes]) => bytes.byteLength > 100).length
  }
  let opened = open()

  const times = [
    await worksOut(() => (opened = open())),
    await worksOut(() => opened.post(visit)),
    await worksOut(() => opened.ask('/', { headers: person })),
    await worksOut(() => opened.ask('/', { headers: person })),
  ]

  expect(times).toEqual([0, 0, 22, 0])
})
