import { describe, expect, it } from 'vitest'
import { using } from './try-run.ts'

const at = 'http://localhost:8787'
const kept = [201, 'Kept as harbour/notes/12.'] as const

/** What was sent to the door by each request. */
const sent = (tool: ReturnType<typeof using>) =>
  Promise.all(
    tool.asked.map(async (request) => ({
      to: `${request.method} ${new URL(request.url).pathname}`,
      body: JSON.parse((await request.text()) || 'null') as unknown,
    })),
  )

// docs/specs/012-command-line/commands.md
describe('reflex note', () => {
  it('sends what somebody wrote, with who they are and when', async () => {
    const tool = using([kept], { REFLEX_AGENT: 'mender-7f3a' })
    const args = [
      '--title',
      'The day',
      '--kind',
      'lesson',
      '--about',
      'harbour/51',
      '--about',
      '1.4.3',
    ]
    expect(await tool.reflex('note', 'harbour', 'The tram', 'kept the day.', ...args)).toBe(0)
    const all = await sent(tool)
    expect(all).toMatchObject([
      {
        to: 'POST /harbour/notes',
        body: {
          at: '1970-01-01T00:00:00.000Z',
          says: 'The tram kept the day.',
          title: 'The day',
          kind: 'lesson',
          about: ['51', '1.4.3'],
          agent: 'mender-7f3a',
        },
      },
    ])
    expect(JSON.stringify(all)).toMatch(/"id":"[\da-f-]{36}"/)
    expect(tool.said).toEqual(['Kept as harbour/notes/12.'])
  })

  it('needs no name of an agent, and reads what is piped in', async () => {
    const tool = using([kept])
    expect(await tool.reflex('note', 'mona/harbour', '-')).toBe(0)
    const [one] = await sent(tool)
    expect(one).toMatchObject({
      to: 'POST /mona/harbour/notes',
      body: { says: '- One of two.\n- The other.' },
    })
    expect(one?.body).not.toHaveProperty('agent')
  })

  it('says later what it is about, or takes it back', async () => {
    const tool = using([
      [200, 'It stands beside that now.'],
      [200, 'It is taken back.'],
    ])
    await tool.reflex('note', 'mona/harbour/notes/12', '--about', 'mona/harbour/51')
    await tool.reflex('note', 'mona/harbour/notes/12', '--undo')
    expect(await sent(tool)).toEqual([
      { to: 'POST /mona/harbour/notes/12', body: { about: ['51'] } },
      { to: 'DELETE /mona/harbour/notes/12', body: null },
    ])
  })

  it.each([
    [['note'], 'Say of what, and what: reflex note harbour "The tram kept the day."'],
    [['note', 'harbour'], 'Say of what, and what'],
    [['note', 'harbour', 'So.', '--undo'], 'Say of what, and what'],
    [['note', 'harbour/notes/12'], 'Say what it is about, as in --about 51'],
    [['note', 'harbour/notes/12', 'So.'], 'A note stays as it was written.'],
    [['note', 'harbour/notes/12', '--kind', 'idea'], 'A note stays as it was written.'],
    [['note', 'https://pier.example/harbour', 'So.'], 'is of another Reflex'],
    [['show', 'harbour', '--kind', 'idea'], 'Only note has --title, --kind, --about and --undo.'],
  ])('does not understand %j', async (args, complaint) => {
    const tool = using()
    expect(await tool.reflex(...args)).toBe(2)
    expect(tool.complained).toEqual([expect.stringContaining(complaint)])
    expect(tool.asked).toHaveLength(0)
  })

  it('ends with 1 when it is refused, and keeps nothing of that', async () => {
    const tool = using([[400, 'there is no 9']])
    expect(await tool.reflex('note', 'harbour', 'So.', '--about', '9')).toBe(1)
    expect(tool.complained).toEqual(['there is no 9'])
    expect(tool.waiting.size).toBe(0)
  })
})

describe('a note that nobody takes', () => {
  it.each([
    [null, `No Reflex answers at ${at}.`],
    [[503, 'A new version comes.'] as const, 'A new version comes.'],
    [[401, 'Show a key.'] as const, 'Show a key.'],
  ])('waits on the machine, and the work goes on: %j', async (answer, why) => {
    const tool = using([answer])
    expect(await tool.reflex('note', 'harbour', 'So.')).toBe(0)
    expect(tool.said).toEqual([
      `${why} The note waits on this machine, and goes along with the next one.`,
    ])
    expect(tool.waiting.size).toBe(1)
  })

  it('goes along with the next one as it was, and the others after it', async () => {
    const tool = using([null, null, kept, kept, [400, 'there is no 9']])
    await tool.reflex('note', 'harbour', 'The first.')
    await tool.reflex('note', 'harbour', 'The second.')
    await tool.reflex('note', 'harbour', 'The third.')
    const all = await sent(tool)
    expect(all[3]).toEqual(all[0])
    expect(all[4]).toEqual(all[1])
    expect(tool.waiting.size).toBe(0)
    expect(tool.said.at(-1)).toBe('A note that waited went along. Kept as harbour/notes/12.')
    expect(tool.complained).toEqual([
      expect.stringMatching(/^A note that waited was refused: there is no 9 It was: .*The second/),
    ])
  })

  it('goes on waiting while nobody takes it, and for another Reflex', async () => {
    const tool = using([null, kept, [500, 'Broken.']])
    tool.waiting.set('0.json', '{"origin":"https://pier.example","path":"/x/notes","body":"{}"}')
    tool.waiting.set('00.json', '[]')
    await tool.reflex('note', 'harbour', 'The first.')
    await tool.reflex('note', 'harbour', 'The second.')
    expect(tool.asked).toHaveLength(3)
    expect(tool.waiting.size).toBe(3)
  })

  it('is not lost without a word where the machine cannot keep it', async () => {
    const tool = using([null], { HOME: '/no' })
    expect(await tool.reflex('note', 'harbour', 'So.')).toBe(1)
    expect(tool.complained[0]).toContain('could not be kept on this machine either')
  })
})
