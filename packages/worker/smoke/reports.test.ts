import { execFile } from 'node:child_process'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { beforeAll, describe, expect, it, onTestFinished } from 'vitest'
import { NODE, Package, type Packed } from './package.ts'
import { Reflex } from './reflex.ts'

const vocabulary = { users: 'visits', steps: ['pull'] }
const visit = { place: 'server', by: 'person', runs: 1 }

/** As large as a picture may be, for a row of a Durable Object holds no more than 2 MB. */
const pictureOf = (last: number): Uint8Array => {
  const bytes = new Uint8Array(1024 * 1024)
  bytes.set([0xff, 0xd8, 0xff])
  bytes.set([last], bytes.length - 1)
  return bytes
}
const [before, after] = [pictureOf(1), pictureOf(2)]

const report = {
  id: '0f8b2c1e-6a57-4a0e-9d0b-3b5f7a1c9e42',
  kind: 'bug',
  title: 'The timetable jumps back to today',
  reporter: { id: 'u_81f2', name: 'Ada', kind: 'account' },
  picture: { data: `data:image/jpeg;base64,${before.toBase64()}`, source: 'captured' },
}

let made: Packed
beforeAll(async () => {
  ;[made] = await Promise.all([Package.pack(), Reflex.build()])
})

/** A Reflex with one project, whose server and whose agent show what they have to. */
const atHome = async () => {
  const reflex = await Reflex.start(await Reflex.newFolder())
  onTestFinished(reflex.stop)
  return { reflex, name: 'harbour', makers: {}, sites: {}, key: '' }
}
const hosted = async () => {
  const folder = await Reflex.newFolder()
  await Reflex.hostedIn(folder)
  const reflex = await Reflex.start(await Reflex.newFolder(), folder)
  onTestFinished(reflex.stop)
  const { keys, makers, sites } = await reflex.openAccount()
  return { reflex, name: 'mona/harbour', makers, sites, key: keys.makers }
}

// docs/specs/016-reports/reports.md
describe('a report', () => {
  it.each([
    ['at home', atHome],
    ['hosted', hosted],
  ])('goes to an agent, and an answer comes back, %s', async (_, open) => {
    const { reflex, name, makers, sites, key } = await open()
    const seen = async () => {
      const [, words] = await reflex.ask('GET', `/${name}/reports?of=u_81f2`, { headers: sites })
      return JSON.parse(words) as unknown
    }
    const put = { body: vocabulary, headers: makers }
    await reflex.ask('PUT', `/${name}`, put)
    await reflex.ask('POST', `/${name}/autofix`, { body: 'does=on', headers: makers })
    await reflex.ask('POST', `/${name}`, { body: { ...visit, version: '1.4.2' }, headers: sites })
    expect(await reflex.ask('POST', `/${name}/reports`, { body: report, headers: sites })).toEqual([
      201,
      '{"number":1}',
    ])

    const folder = await Reflex.newFolder()
    const env = {
      ...process.env,
      REFLEX_URL: reflex.address,
      REFLEX_AGENT: 'mender-1',
      REFLEX_KEY: key,
    }
    const run = async (...args: string[]) =>
      (await promisify(execFile)(NODE, [made.command, ...args], { env, cwd: folder })).stdout
    const its = `${name}/reports/1`
    expect(await run('list')).toContain(`- ${its}, waiting: Somebody reports a bug: "The timetable`)
    expect(await run('take', its)).toContain('~~~~text of the reporter\nThe timetable jumps')
    expect(await run('picture', its, 'seen')).toBe('The picture is in seen.jpg.\n')
    expect(new Uint8Array(await readFile(join(folder, 'seen.jpg')))).toEqual(before)
    expect(await seen()).toMatchObject({ reports: [{ stands: 'looking' }] })

    await writeFile(join(folder, 'after.jpg'), after)
    const tell = 'It now stays on the day you chose.'
    const done = ['done', its, '1.4.3', '--tell', tell, '--points', '2', '--picture', 'after.jpg']
    expect(await run(...done)).toContain('Your words are kept.')
    expect(await seen()).toMatchObject({ reports: [{ stands: 'looking', answers: [] }] })

    await reflex.ask('POST', `/${name}`, { body: { ...visit, version: '1.4.3' }, headers: sites })
    expect(await seen()).toMatchObject({
      points: { all: 2, bug: 2, idea: 0 },
      reports: [{ stands: 'done', answers: [{ by: name, words: tell, hasPicture: true }] }],
    })
    const picture = await fetch(`${reflex.address}/${name}/reports/1/answers/1/picture?of=u_81f2`, {
      headers: sites,
    })
    expect(new Uint8Array(await picture.arrayBuffer())).toEqual(after)

    const stars = (given: number, words: string | null) =>
      reflex.ask('POST', `/${name}/reports/1/stars`, {
        body: { of: 'u_81f2', given, words },
        headers: sites,
      })
    expect(await stars(2, 'It still jumps.')).toEqual([204, ''])
    expect(await seen()).toMatchObject({ points: { all: 0 }, reports: [{ stands: 'back' }] })
    expect(await run('show', its)).toContain('~~~~text of the reporter\nIt still jumps.\n~~~~')
    expect(await stars(5, null)).toEqual([204, ''])
    expect(await seen()).toMatchObject({ points: { all: 2 }, reports: [{ stands: 'done' }] })

    const leaves = await reflex.ask('DELETE', `/${name}/reports?of=u_81f2`, { headers: sites })
    expect(leaves).toEqual([204, ''])
    expect(await seen()).toEqual({ points: { all: 0, bug: 0, idea: 0 }, reports: [] })
    expect(reflex.said()).not.toContain('jumps')
  })
})
