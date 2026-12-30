import { describe, expect, it } from 'vitest'
import { mona, open, visit, vocabulary } from './try-door.ts'

const picture = `data:image/svg+xml;base64,${btoa('<svg xmlns="http://www.w3.org/2000/svg"/>')}`
const face = JSON.stringify({ name: 'The harbour', picture })

const handOver = async (body: string, setting: Parameters<typeof open>[0] = {}) => {
  const reflex = open(setting)
  await reflex.put(vocabulary)
  const answer = await reflex.ask('/mona/harbour/face', { method: 'PUT', body, headers: mona })
  return { ...reflex, answer }
}

const person = { ...mona, accept: 'text/html' }

// docs/specs/010-places/face.md
describe('the face of a project', () => {
  it.each(['/', '/mona/harbour', '/mona/harbour/happened', '/?find=harbour'])(
    'is what the project is called on %s',
    async (path) => {
      const { answer, ask } = await handOver(face)
      expect(answer).toEqual([200, 'It is known by that from now on.'])

      const [status, page] = await ask(path, { headers: person })
      expect(status).toBe(200)
      expect(page).toContain('The harbour')
      expect(page).not.toMatch(/<x-/)
    },
  )

  it('is a picture beside it, which the first page shows and never runs', async () => {
    const { ask, post } = await handOver(face)
    await post(visit)

    const [, page] = await ask('/', { headers: person })
    expect(page).toContain(`<image href="${picture}" width="96" height="96" />`)
    expect(page).toContain('<title>All is well. Nothing needs you. Reflex</title>')
  })

  it('is in the title of the page as well', async () => {
    const { ask, post } = await handOver(face)
    await post({ ...visit, errors: [{ step: 'pull' }] })

    expect((await ask('/', { headers: person }))[1]).toContain(
      '<title>The harbour is quiet again. Nothing needs you now. Reflex</title>',
    )
  })

  it('stands behind the address in the text of the first page', async () => {
    const { ask } = await handOver(face)

    expect((await ask('/', { headers: mona }))[1]).toContain(
      '\n- mona/harbour (The harbour), new: ',
    )
  })

  it('is refused when it is none, and the log repeats nothing of it', async () => {
    const { answer, logged } = await handOver('{"name":""}')

    expect(answer).toEqual([400, 'name has to be a name of at most 40 letters, on one line'])
    expect(logged.at(-1)).toEqual({
      level: 'warn',
      what: 'the face of a project was refused',
      project: 'mona/harbour',
    })
  })

  it('is missed by nobody when its project does not say it', async () => {
    const { ask, logged } = await handOver(face, {
      broken: { face: () => Promise.reject(new Error('it is overloaded')) },
    })

    const [status, page] = await ask('/', { headers: person })
    expect(status).toBe(200)
    expect(page).toMatch(/<span class="its"\s*>mona\/<\/span\s*>harbour/)
    expect(logged.at(-1)).toMatchObject({
      level: 'warn',
      what: 'a project did not say what it is called',
      project: 'mona/harbour',
    })
    expect(logged.at(-1)?.why).toContain('it is overloaded')
  })
})
