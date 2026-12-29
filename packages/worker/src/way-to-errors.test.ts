import { describe, expect, it } from 'vitest'
import { mona, open, vocabulary } from './try-door.ts'

const html = { headers: { ...mona, accept: 'text/html' } }
const wayIn = (page: string) => /id="to-errors"\s+href="([^"]*)"/.exec(page)?.[1]

describe('the way to the errors in log lines', () => {
  it('leads from the first page to those of all, and from a project to its own', async () => {
    const { put, ask } = open({ keepsLines: true })
    for (const name of ['harbour', 'tram']) await put(vocabulary, mona, name)

    expect(wayIn((await ask('/', html))[1])).toBe('/_/errors')
    expect(wayIn((await ask('/mona/tram', html))[1])).toBe('/mona/tram/errors')
  })

  it('is not there where no line is kept', async () => {
    const { put, ask } = open()
    await put(vocabulary)

    expect(wayIn((await ask('/', html))[1])).toBeUndefined()
  })
})
