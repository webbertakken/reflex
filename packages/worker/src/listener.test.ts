import { createHmac } from 'node:crypto'
import type { NewTask } from '@reflex/ledger'
import type { Noted } from '@reflex/strangers'
import { describe, expect, it } from 'vitest'
import { Listener } from './listener.ts'

const now = Date.parse('2026-12-26T10:00:00.900Z')
const put = now - 5000
const task: NewTask = {
  id: 7,
  put,
  users: 'visits',
  problem: 51,
  about: { step: 'pull', file: null, sentence: null },
}

const secret = Buffer.alloc(24, 7).toString('base64')
const hosted = {
  REFLEX_WEBHOOK: 'https://listener.example/reflex',
  REFLEX_WEBHOOK_SECRET: `whsec_${secret}`,
  REFLEX_ADDRESS: 'https://reflex.example',
}

/** A listener that answers this, and all that it was sent. */
const listening = (answer: () => Promise<Response>, told: object = {}) => {
  const sent: Request[] = []
  const ask = (request: Request) => {
    sent.push(request)
    return answer()
  }
  const listener = Listener.from({ ...hosted, ...told }, ask, () => now)
  if (listener === null || 'wrong' in listener) throw new Error('nobody can be told')
  return { sent, tell: () => listener.tell('harbour', task) }
}
const with204 = async () => new Response(null, { status: 204 })

/** Two tasks that are put at this moment, for a listener that says this of each. */
const telling = (tell: Listener['tell'], at = put) => {
  const [heard, noted]: [number[], Noted[]] = [[], []]
  const news = {
    next: () =>
      [7, 8].map((id) => ({ ...task, id, put: at })).find(({ id }) => !heard.includes(id)),
    told: ({ id }: NewTask) => void heard.push(id),
  }
  const note = (one: Noted) => void noted.push(one)
  return {
    heard,
    noted,
    tellAll: () => Listener.tellAll({ tell }, 'harbour', news, note, () => now),
  }
}

const wrongIn = (told: object) => Listener.from({ ...hosted, ...told }, with204, () => now)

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
        task: 'harbour/51',
        asks: 'repair',
        says: 'An unknown error in the step "pull".',
        link: 'https://reflex.example/harbour/51',
      },
    })

    const [id, seconds] = [`harbour-7-${put}`, Math.floor(now / 1000)]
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

  it('is nobody unless there is an address to tell', () => {
    expect(Listener.from({}, with204, () => now)).toBeNull()
  })

  it.each([24, 64])('takes a secret of %i bytes', (length) => {
    const long = `whsec_${Buffer.alloc(length).toString('base64')}`

    expect(() => listening(with204, { REFLEX_WEBHOOK_SECRET: long })).not.toThrow()
  })

  it.each([
    [{ REFLEX_WEBHOOK: 'listener' }, 'REFLEX_WEBHOOK has to be an address with https'],
    [{ REFLEX_WEBHOOK: 'http://a.example' }, 'REFLEX_WEBHOOK has to be an address with https'],
    [{ AT_HOME: 'yes' }, 'nothing leaves a Reflex at home'],
    [
      { REFLEX_WEBHOOK_SECRET: undefined },
      'REFLEX_WEBHOOK_SECRET has to be whsec_ and 24 to 64 bytes in base64',
    ],
    [
      { REFLEX_WEBHOOK_SECRET: `whsec_${Buffer.alloc(23).toString('base64')}` },
      'REFLEX_WEBHOOK_SECRET has to be whsec_ and 24 to 64 bytes in base64',
    ],
    [
      { REFLEX_WEBHOOK_SECRET: `whsec_${Buffer.alloc(65).toString('base64')}` },
      'REFLEX_WEBHOOK_SECRET has to be whsec_ and 24 to 64 bytes in base64',
    ],
    [
      { REFLEX_WEBHOOK_SECRET: `a whsec_${secret}` },
      'REFLEX_WEBHOOK_SECRET has to be whsec_ and 24 to 64 bytes in base64',
    ],
    [
      { REFLEX_WEBHOOK_SECRET: `whsec_${secret}A` },
      'REFLEX_WEBHOOK_SECRET has to be whsec_ and 24 to 64 bytes in base64',
    ],
    [{ REFLEX_ADDRESS: undefined }, 'REFLEX_ADDRESS has to say where this Reflex is reached'],
  ])('cannot be told with %j', (told, wrong) => {
    expect(wrongIn(told)).toEqual({ wrong })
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
