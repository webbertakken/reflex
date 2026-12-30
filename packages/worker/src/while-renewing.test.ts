import type { Noted } from '@reflex/strangers'
import { describe, expect, it } from 'vitest'
import { StillRenewing } from './same-code.ts'
import { WhileRenewing } from './while-renewing.ts'

const page = (words: string, status = 200) => new Response(words, { status })

/** A Worker that is asked this while an object runs other code, which answers a whole request so. */
const asking = async (
  drawn: () => Promise<Response>,
  { method = 'GET', thrown }: { readonly method?: string; readonly thrown?: Error } = {},
) => {
  const logged: Noted[] = []
  const did: string[] = []
  const object = {
    fetch: (request: Request) => {
      did.push(`the object ${new URL(request.url).pathname}`)
      return drawn()
    },
  }
  const answer = await WhileRenewing.answer(
    new Request('https://reflex.example/mona/harbour', { method }),
    {
      atOnce: () => {
        did.push('at once')
        return Promise.reject(thrown ?? new StillRenewing('it runs other code', object))
      },
      patiently: async () => {
        did.push('patiently')
        return page('by the Worker')
      },
      note: (noted) => logged.push(noted),
    },
  )
  return { words: await answer.text(), logged, did }
}

// docs/specs/003-system-architecture/architecture.md, "While a new version comes"
describe('a page while an object runs other code', () => {
  it('is drawn by that object', async () => {
    expect(await asking(async () => page('by the object'))).toEqual({
      words: 'by the object',
      did: ['at once', 'the object /mona/harbour'],
      logged: [{ level: 'info', what: 'an object of other code drew the page' }],
    })
  })

  it('is waited for where that object meets other code as well', async () => {
    expect(await asking(async () => page('one moment', 503))).toEqual({
      words: 'by the Worker',
      did: ['at once', 'the object /mona/harbour', 'patiently'],
      logged: [{ level: 'info', what: 'an object of other code could not draw the page yet' }],
    })
  })

  it('is waited for where that object is cut off, or cannot draw', async () => {
    const { words, logged } = await asking(() => Promise.reject(new Error('it was reset')))

    expect(words).toBe('by the Worker')
    expect(logged).toMatchObject([{ level: 'warn', what: 'an object of other code drew no page' }])
    expect(logged[0]?.why).toContain('it was reset')
  })

  it('says what else broke', async () => {
    const thrown = new Error('disk full')
    await expect(asking(async () => page(''), { thrown })).rejects.toBe(thrown)
  })

  it('is no act, which waits, for it is never done twice', async () => {
    const { did } = await asking(async () => page('by the object'), { method: 'POST' })
    expect(did).toEqual(['patiently'])
  })
})
