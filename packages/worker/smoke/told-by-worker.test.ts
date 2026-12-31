import { execFile } from 'node:child_process'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { build } from 'rolldown'
import * as v from 'valibot'
import { beforeAll, describe, expect, it, onTestFinished } from 'vitest'
import { Package, type Packed } from './package.ts'
import { Reflex } from './reflex.ts'

const VOCABULARY = `
  import { ServerVocabulary } from '@webbertakken/reflex/worker'
  export const vocabulary = ServerVocabulary.of({
    routes: ['/rooms/[room]'],
    events: { ferry: { sail: ['north'] } },
    sentences: [{ words: 'no seat on [ferry]', owner: 'project' }],
  })
`

/** A Worker of a ferry company with an object of its own. What it sends stays in it, for nobody else listens. */
const FERRY = `
  import { DurableObject, waitUntil } from 'cloudflare:workers'
  import { tellReflex } from '@webbertakken/reflex/worker'
  import { vocabulary } from './vocabulary.js'

  const sent = []
  globalThis.fetch = async (to, { headers, body }) => {
    sent.push({ to, headers, body })
    return new Response(null, { status: 204 })
  }
  const reflex = tellReflex({
    reflex: 'https://reflex.example/mona/ferry', key: 'a site', version: '4.8.1', vocabulary, waitUntil,
  })
  const byBinding = tellReflex({
    reflex: 'https://reflex.example/mona/pier', version: '4.8.1', vocabulary, waitUntil,
    fetch: async (to, { headers, body }) => {
      sent.push({ to: 'the binding, to ' + to, headers, body })
      return new Response(null, { status: 204 })
    },
  })

  export class Room extends DurableObject {
    fetch() {
      const undone = undefined
      try { undone.seat() } catch (error) { reflex.error(error, '/rooms/anna') }
      reflex.event('ferry', 'sail', 'north')
      reflex.by('test').event('ferry', 'sail', 'north')
      reflex.by('test').ran()
      return new Response('sailed')
    }
  }
  export default {
    async fetch(request, env) {
      const { pathname } = new URL(request.url)
      if (pathname === '/sent') return Response.json(sent)
      reflex.error(new Error('no seat on Pioneer for anna'), pathname)
      reflex.answered(pathname, 200)
      byBinding.answered(pathname, 200)
      return env.ROOM.get(env.ROOM.idFromName('one')).fetch(request)
    },
  }
`

const SETTINGS = {
  name: 'ferry',
  main: 'dist/index.js',
  no_bundle: true,
  compatibility_date: '2026-12-01',
  durable_objects: { bindings: [{ name: 'ROOM', class_name: 'Room' }] },
  exports: { Room: { type: 'durable-object', storage: 'sqlite' } },
}

const Sent = v.array(
  v.object({ to: v.string(), headers: v.record(v.string(), v.string()), body: v.string() }),
)

const isBound = ({ to }: { readonly to: string }): boolean => to.startsWith('the binding')

let made: Packed
beforeAll(async () => {
  ;[made] = await Promise.all([Package.pack(), Reflex.build()])
})

// docs/specs/009-sending/server.md, "A Worker"
describe('what a Worker tells', { timeout: 30_000 }, () => {
  it('is gathered over its requests and its objects, and told once, with where it arose', async () => {
    const folder = await made.installed({
      'ferry.js': FERRY,
      'vocabulary.js': VOCABULARY,
      'wrangler.jsonc': JSON.stringify(SETTINGS),
    })
    await build({
      cwd: folder,
      input: 'ferry.js',
      external: ['cloudflare:workers'],
      output: { file: join(folder, 'dist/index.js'), format: 'esm', sourcemap: true },
    })
    const ferry = await Reflex.start(await Reflex.newFolder(), folder)
    onTestFinished(ferry.stop)
    for (let nth = 0; nth < 3; nth += 1) await ferry.ask('GET', '/rooms/anna')
    expect(await ferry.ask('GET', '/sent')).toEqual([200, '[]'])

    let sent: v.InferOutput<typeof Sent> = []
    await expect
      .poll(
        async () => {
          sent = v.parse(Sent, JSON.parse((await ferry.ask('GET', '/sent'))[1]))
          return sent.length
        },
        { timeout: 9000, interval: 200 },
      )
      .toBe(3)
    const [bound] = sent.filter(isBound)
    expect(bound?.to).toBe('the binding, to https://reflex.example/mona/pier')
    expect(bound?.body).toContain('"runs":3')
    const own = sent.filter((one) => !isBound(one))
    const [message, ofTest] = own.toSorted((one, other) => other.body.length - one.body.length)
    expect(JSON.parse(String(ofTest?.body))).toMatchObject({
      by: 'test',
      runs: 3,
      events: [{ event: ['ferry', 'sail', 'north'], times: 3 }],
      errors: [],
    })
    expect(message).toMatchObject({
      to: 'https://reflex.example/mona/ferry',
      headers: { authorization: 'Bearer a site' },
    })
    expect(JSON.parse(String(message?.body))).toMatchObject({
      place: 'server',
      by: 'person',
      runs: 3,
      events: [{ event: ['ferry', 'sail', 'north'], times: 3 }],
      errors: [
        { step: '/rooms/[room]', words: 'no seat on [ferry]', times: 3 },
        { step: '/rooms/[room]', times: 3 },
      ],
    })
    expect(message?.body).not.toMatch(/anna|Pioneer/)

    const hosted = await Reflex.newFolder()
    await Reflex.hostedIn(hosted)
    const reflex = await Reflex.start(await Reflex.newFolder(), hosted)
    onTestFinished(reflex.stop)
    const { keys, sites, makers } = await reflex.openAccount()
    const env = { ...process.env, REFLEX_URL: reflex.address, REFLEX_KEY: keys.makers }
    const command = async (...words: string[]) =>
      (await promisify(execFile)(process.execPath, [made.command, ...words], { env, cwd: folder }))
        .stdout
    await command('vocabulary', 'mona/ferry', 'vocabulary.js')
    await command('maps', 'mona/ferry', '4.8.1', 'dist')

    expect(
      await reflex.ask('POST', '/mona/ferry', { body: message?.body, headers: sites }),
    ).toEqual([204, ''])
    const [, problem] = await reflex.ask('GET', '/mona/ferry/2', {
      headers: { ...makers, accept: 'text/markdown' },
    })
    expect(problem).toContain('ferry.js')
  })
})
