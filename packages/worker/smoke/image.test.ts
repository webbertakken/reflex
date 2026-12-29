import { execFileSync } from 'node:child_process'
import { X509Certificate } from 'node:crypto'
import { chmod, mkdir, readFile, stat } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import * as v from 'valibot'
import { beforeAll, describe, expect, it, onTestFinished } from 'vitest'
import { Reflex } from './reflex.ts'
import { Started } from './started.ts'

const REFLEX_KEY = 'the key of who runs it, which is long'
const visit = { place: 'server', version: '1.0.4', by: 'person', runs: 3 }

const start = async (folder: string, vars: Readonly<Record<string, string>> = { REFLEX_KEY }) => {
  const reflex = await Started.in(folder, vars)
  onTestFinished(() => reflex.stop('SIGKILL'))
  return reflex
}

const certificateIn = async (folder: string) =>
  new X509Certificate(await readFile(join(folder, 'data/https/certificate.pem')))

const makersOf = (answer: string) =>
  v.parse(v.object({ makers: v.string() }), JSON.parse(answer)).makers

const read = (file: string) => readFile(resolve(import.meta.dirname, '..', file), 'utf8')

beforeAll(async () => {
  await Reflex.build()
})

describe('the image', () => {
  it('keeps whole lines behind a key, and still has them after it was cut off', async () => {
    const folder = await Started.newFolder()
    const reflex = await start(folder)
    const line = { at: Date.now(), level: 'error', from: 'api', line: 'no room for the Ada' }

    const [, opened] = await reflex.ask('PUT', '/mona', { key: REFLEX_KEY })
    const key = makersOf(opened)
    const told = [
      await reflex.ask('PUT', '/mona/harbour', { key, body: { users: 'visits' } }),
      await reflex.ask('PUT', '/mona/harbour/sources', { key, body: { lasting: ['api'] } }),
      await reflex.ask('POST', '/mona/harbour', { key, body: { ...visit, logs: [line] } }),
      await reflex.ask('GET', '/mona/harbour/logs'),
    ]
    await reflex.stop('SIGKILL')
    const again = await start(folder)

    expect(told).toEqual([
      [204, ''],
      [204, ''],
      [204, ''],
      [401, 'This takes the key of its makers.'],
    ])
    expect(await again.ask('GET', '/mona/harbour/logs', { key })).toEqual([
      200,
      expect.stringContaining('error api: no room for the Ada'),
    ])
    expect(again.said()).not.toContain('REFLEX_LINES_DAYS')
  })

  it('does not start without a long key, or with an address that is not HTTPS', async () => {
    const folder = await Started.newFolder()

    const [none, short, open] = [
      await start(folder, {}),
      await start(folder, { REFLEX_KEY: 'short' }),
      await start(folder, { REFLEX_KEY, REFLEX_ADDRESS: 'http://harbour.example' }),
    ]

    expect([none.isUp, short.isUp, open.isUp]).toEqual([false, false, false])
    expect(none.said()).toContain('REFLEX_KEY needs 32 characters or more')
    expect(short.said()).toContain('REFLEX_KEY needs 32 characters or more')
    expect(open.said()).toContain('REFLEX_ADDRESS has to begin with https://')
  })

  it('says so when it may not write to its data', async () => {
    const folder = await Started.newFolder()
    await chmod(join(folder, 'data'), 0o500)

    const reflex = await start(folder)

    expect(reflex.isUp).toBe(false)
    expect(reflex.said()).toContain('may not write to the folder of its data')
  })
})

describe('its certificate', () => {
  it('names the address, and only its owner reads its key', async () => {
    const folder = await Started.newFolder()

    const reflex = await start(folder, { REFLEX_KEY, REFLEX_ADDRESS: 'https://192.168.7.9:8443/' })
    const made = await certificateIn(folder)

    expect(made.checkIP('192.168.7.9')).toBe('192.168.7.9')
    expect(reflex.said()).toContain(made.fingerprint256)
    expect((await stat(join(folder, 'data/https/key.pem'))).mode & 0o777).toBe(0o600)
    expect(await reflex.ask('GET', '/_/ready', {}, '192.168.7.9')).toEqual([
      404,
      'There is nothing here.',
    ])
  })

  it('stays as it is, until the address is another one', async () => {
    const folder = await Started.newFolder()
    const vars = { REFLEX_KEY, REFLEX_ADDRESS: 'https://harbour.example' }

    await (await start(folder, vars)).stop()
    const first = await certificateIn(folder)
    await (await start(folder, vars)).stop()
    const second = await certificateIn(folder)
    await (await start(folder, { REFLEX_KEY, REFLEX_ADDRESS: 'https://[fd00::1]:8443' })).stop()
    const third = await certificateIn(folder)

    expect(first.checkHost('harbour.example')).toBe('harbour.example')
    expect(second.fingerprint256).toBe(first.fingerprint256)
    expect(third.checkIP('fd00::1')).toBe('fd00::1')
    expect(third.publicKey.equals(first.publicKey)).toBe(true)
  })

  it('is left alone when it is one that somebody else made', async () => {
    const folder = await Started.newFolder()
    const https = join(folder, 'data/https')
    await mkdir(https)
    const makes = 'req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -days 1'.split(' ')
    const files = ['-keyout', join(https, 'key.pem'), '-out', join(https, 'certificate.pem')]
    const names = ['-subj', '/CN=tram', '-addext', 'subjectAltName=DNS:tram.example']
    execFileSync('openssl', [...makes, ...files, ...names], { stdio: 'ignore' })
    const theirs = await certificateIn(folder)

    const reflex = await start(folder, { REFLEX_KEY, REFLEX_ADDRESS: 'https://harbour.example' })

    expect((await certificateIn(folder)).fingerprint256).toBe(theirs.fingerprint256)
    expect(await reflex.ask('GET', '/_/ready', {}, 'tram.example')).toEqual([
      404,
      'There is nothing here.',
    ])
  })
})

describe('what the image is made of', () => {
  it('is the Worker of wrangler.jsonc, with every variable that a Worker is told', async () => {
    const [image, home, env] = [
      await read('image/reflex.capnp'),
      await read('wrangler.jsonc'),
      await read('src/env.ts'),
    ]
    const day = /"compatibility_date": "([^"]+)"/.exec(home)?.[1]
    const variables = env.match(/\bREFLEX_[A-Z_]+/g) ?? []

    expect(image).toContain(`compatibilityDate = "${day}"`)
    expect(variables).not.toEqual([])
    for (const name of variables) expect(image).toContain(`fromEnvironment = "${name}"`)
  })
})
