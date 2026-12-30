import { createHmac } from 'node:crypto'
import type { NewTask } from '@reflex/ledger'
import type { Noted } from '@reflex/strangers'
import { describe, expect, it } from 'vitest'
import { Listener, type News } from './listener.ts'

const now = Date.parse('2026-12-26T10:00:00.900Z')
const put = now - 5000
const task: NewTask = {
  id: 7,
  put,
  users: 'visits',
  problem: 51,
  about: { place: 'machine', step: 'pull', called: null, harm: null, file: null, sentence: null },
}

const secret = Buffer.alloc(24, 7).toString('base64')
const named = { address: 'https://listener.example/reflex', secret: `whsec_${secret}` }

/** A listener that answers this, and all that it was sent. */
const listening = (answer: () => Promise<Response>) => {
  const sent: Request[] = []
  const ask = (request: Request) => {
    sent.push(request)
    return answer()
  }
  const listener = Listener.at(named, 'https://reflex.example', ask, () => now)
  if ('wrong' in listener) throw new Error('nobody can be told')
  return { sent, tell: () => listener.tell('mona/harbour', task) }
}
const with204 = async () => new Response(null, { status: 204 })

/** Two tasks that are put at this moment, for a listener that says this of each. */
const telling = (tell: Listener['tell'], at = put, ids = [7, 8]) => {
  const [heard, noted]: [number[], Noted[]] = [[], []]
  const news = {
    heard: async (): Promise<Awaited<ReturnType<News['heard']>>> => ({
      project: 'harbour',
      listener: { tell },
    }),
    next: () => ids.map((id) => ({ ...task, id, put: at })).find(({ id }) => !heard.includes(id)),
    told: ({ id }: NewTask) => void heard.push(id),
  }
  const note = (one: Noted) => void noted.push(one)
  return {
    heard,
    noted,
    news,
    tellAll: () => Listener.tellAll(news, note, () => now),
  }
}

// docs/specs/008-tasks/tasks.md, "Whoever listens"
describe('whoever listens', () => {
  it('is told what is asked, where, and by a signature by whom', async () => {
    const { sent, tell } = listening(with204)

    expect(await tell()).toBeNull()
    const [request] = sent
    const body = await request?.text()
    expect(`${request?.method} ${request?.url}`).toBe('POST https://listener.example/reflex')
    expect(request?.redirect).toBe('manual')
    expect(JSON.parse(body ?? '')).toEqual({
      type: 'task.new',
      timestamp: '2026-12-26T09:59:55.900Z',
      data: {
        task: 'mona/harbour/51',
        asks: 'repair',
        says: 'Something went wrong in the step "pull".',
        link: 'https://reflex.example/mona/harbour/51',
      },
    })

    const [id, seconds] = [`mona/harbour-7-${put}`, Math.floor(now / 1000)]
    const signed = createHmac('sha256', Buffer.from(secret, 'base64'))
      .update(`${id}.${seconds}.${body}`)
      .digest('base64')
    expect(Object.fromEntries(request?.headers ?? [])).toMatchObject({
      'content-type': 'application/json',
      'webhook-id': id,
      'webhook-timestamp': `${seconds}`,
      'webhook-signature': `v1,${signed}`,
    })
  })

  it('has not heard it without a yes, and what went wrong is said', async () => {
    const [busy, elsewhere] = [
      new Response('', { status: 503 }),
      new Response(null, { status: 302 }),
    ]

    expect(await listening(async () => busy).tell()).toBe('it answered 503')
    expect(await listening(async () => elsewhere).tell()).toBe('it answered 302')
    expect(await listening(() => Promise.reject(new Error('nobody is there'))).tell()).toBe(
      'Error: nobody is there',
    )
  })

  it('cannot be told by a Reflex that does not know where it is itself', () => {
    expect(Listener.at(named, undefined, with204, () => now)).toEqual({
      wrong: 'REFLEX_ADDRESS has to say where this Reflex is reached',
    })
  })

  it('hears of one task after the other', async () => {
    const { tellAll, heard, noted } = telling(async () => null)

    expect(await tellAll()).toBeNull()
    expect(heard).toEqual([7, 8])
    expect(noted.map(({ what }) => what)).toEqual([
      'whoever listens was told of a new task',
      'whoever listens was told of a new task',
    ])
  })

  it('hears no more once somebody named another one, or nobody', async () => {
    const { heard, news } = telling(async () => null)
    const whileFirst: News = {
      ...news,
      heard: async () => (heard.length === 0 ? news.heard() : null),
    }

    expect(
      await Listener.tellAll(
        whileFirst,
        () => undefined,
        () => now,
      ),
    ).toBeNull()
    expect(heard).toEqual([7])
  })

  it('hears of 20 at once, and of the rest right after that', async () => {
    const ids = Array.from({ length: 21 }, (_, nth) => nth)
    const { tellAll, heard } = telling(async () => null, put, ids)

    expect(await tellAll()).toBe(now)
    expect(heard).toHaveLength(20)
    expect(await tellAll()).toBeNull()
    expect(heard).toEqual(ids)
  })

  it.each([
    [0, 60_000],
    [60_000, 60_000],
    [600_000, 600_000],
    [86_400_000, 3_600_000],
  ])('hears of one that waits for %i ms again in %i, and of no other before', async (age, wait) => {
    const { tellAll, heard, noted } = telling(async () => 'it answered 503', now - age)

    expect(await tellAll()).toBe(now + wait)
    expect(heard).toEqual([])
    expect(noted).toEqual([
      {
        level: 'warn',
        what: 'whoever listens did not hear of a new task',
        project: 'harbour',
        why: 'it answered 503',
      },
    ])
  })
})
