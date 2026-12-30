import { describe, expect, it } from 'vitest'
import { mona, open, vocabulary } from './try-door.ts'

describe('a vocabulary', () => {
  it('is taken from the makers, and puts the project on the list', async () => {
    const { put, names, logged } = open()

    expect(await put(vocabulary)).toEqual([204, ''])
    expect(names()).toEqual(['harbour'])
    expect(logged).toEqual([
      { level: 'info', what: 'a vocabulary was published', project: 'mona/harbour' },
    ])
  })

  it('is refused with what is wrong', async () => {
    const { put, names } = open()

    expect(await put({ users: 'people' })).toEqual([
      400,
      'users has to be repositories, visitors or visits',
    ])
    expect(await put('x'.repeat(1024 * 1024))).toEqual([413, 'This takes at most 1024 KB.'])
    expect(names()).toEqual([])
  })

  it('is refused when the account may have no more projects', async () => {
    const { put, accounts, projects } = open()
    accounts.allow('mona', { projects: 1 })
    await put(vocabulary)

    expect(await put(vocabulary, mona, 'tram')).toEqual([
      409,
      'Nothing changed: mona has 1 projects, and may have no more.',
    ])
    expect(await put(vocabulary)).toEqual([204, ''])
    expect(projects.size).toBe(1)
  })
})

describe('the name of a project', () => {
  it.each(['/Harbour', '/a%20b', '/-a', `/${'a'.repeat(41)}`, '/harbour/x/y', '/.env'])(
    'is short and plain, which %s is not',
    async (path) => {
      const { ask, logged } = open({ atHome: true })

      expect(await ask(path, { method: 'POST', body: '{}' })).toEqual([
        404,
        'There is nothing here.',
      ])
      expect(logged).toEqual([])
    },
  )

  it('takes a message or a vocabulary, and nothing else', async () => {
    const { door } = open()
    const answer = await door(
      new Request('https://reflex.example/mona/harbour', { method: 'DELETE' }),
    )

    expect([answer.status, answer.headers.get('allow')]).toEqual([405, 'GET, POST, PUT'])
  })
})
