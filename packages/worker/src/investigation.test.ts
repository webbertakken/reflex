import { describe, expect, it } from 'vitest'
import { now, open, visit, vocabulary } from './try-door.ts'

const at = '/harbour/errors/1'
const task = '/harbour/queue/errors/1'
const line = { at: now - 1000, level: 'error', from: 'api', line: 'no room for 3 ships' }

const start = async () => {
  const { put, post, ask } = open({ atHome: true })
  await put(vocabulary)
  await post({ ...visit, logs: [line] })
  return {
    ask,
    say: (body: string) => ask(at, { method: 'POST', body }),
    act: (does: object) =>
      ask(task, { method: 'POST', body: JSON.stringify({ agent: 'Ada', ...does }) }),
    page: async () => (await ask(at, { headers: { accept: 'text/html' } }))[1],
  }
}

describe('looking into a fault', () => {
  it('goes from a press on its page to an agent, and back', async () => {
    const { ask, say, act, page } = await start()
    expect(await page()).toContain('>Investigate</button>')

    expect(await say('does=investigate')).toEqual([
      200,
      'It is on the queue, for the next agent that is free.',
    ])
    expect(await page()).toContain('Asked just now. It waits for an agent.')
    expect(await page()).not.toContain('>Investigate</button>')
    expect((await ask(at))[1]).toContain(
      'Somebody asked an agent to look into it. Asked just now. It waits for an agent.\n- Take it back: `does=undo`',
    )
    const [, queue] = await ask('/harbour/queue')
    expect(queue).toContain('harbour/errors/1')
    expect(queue).toContain('no room for <num> ships')

    const [status, taken] = await act({ does: 'take' })
    expect([status, taken]).toEqual([
      200,
      expect.stringContaining(
        'End it with: reflex done harbour/errors/1 <version>, or, when there is nothing to repair: reflex answer harbour/errors/1 <words>',
      ),
    ])
    await act({ does: 'ask', words: 'Which?', choices: ['North', 'South'], pick: 0 })
    expect((await ask(at))[1]).toContain('- South: `does=choose&choice=1`')
    expect(await say('does=choose&choice=1')).toEqual([
      200,
      'The agent reads your choice at its next sign.',
    ])
    await act({ does: 'done', version: '1.0.5' })

    const ended = await page()
    expect(ended).toContain('Repaired in 1.0.5.')
    expect(ended).toContain('<b>Error, resolved</b>')
    expect(ended).toContain('>Investigate again</button>')
  })

  it('can be taken back', async () => {
    const { say, page } = await start()
    await say('does=investigate')

    expect(await say('does=undo')).toEqual([200, 'Nobody looks for it any more.'])
    expect(await page()).toContain('>Investigate</button>')
  })
})
