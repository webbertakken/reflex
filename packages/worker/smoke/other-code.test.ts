import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { build } from 'rolldown'
import { beforeAll, describe, expect, it, onTestFinished } from 'vitest'
import { Reflex } from './reflex.ts'

const VERSIONS = /project:`[\da-f]{12}`,accounts:`[\da-f]{12}`,built:\w+/
const SAYS = 'Nothing needs you'

type Differs = {
  /** When the code of the objects was built, where 1 is before the Worker and Infinity after it. */
  readonly built: number
  readonly ofAccounts: boolean
}

/**
 * A folder with a Worker as it is right after a deploy: its objects run other code than itself, which
 * calls it "Nothing at all" when nothing needs somebody.
 */
const betweenVersions = async ({ built, ofAccounts }: Differs): Promise<string> => {
  const folder = await Reflex.newFolder()
  await Reflex.toldIn(folder, { AT_HOME: 'yes' })
  const file = join(folder, 'dist/worker.js')
  const now = await readFile(file, 'utf8')
  const accounts = /accounts:`([\da-f]{12})`/.exec(now)?.[1]
  const other = now
    .replace(
      VERSIONS,
      `project:\`other\`,accounts:\`${ofAccounts ? 'other' : accounts}\`,built:${built}`,
    )
    .replaceAll(SAYS, 'Nothing at all')
  expect(other).toContain('project:`other`')
  expect(other).toContain('Nothing at all')

  await writeFile(join(folder, 'now.js'), now)
  await writeFile(join(folder, 'other.js'), other)
  await writeFile(
    join(folder, 'both.js'),
    "export { Project, Accounts } from './other.js'\nexport { default } from './now.js'\n",
  )
  await build({
    cwd: folder,
    input: 'both.js',
    external: ['cloudflare:workers'],
    output: { file, format: 'esm' },
  })
  return folder
}

let data: string
beforeAll(async () => {
  await Reflex.build()
  data = await Reflex.newFolder()
  const reflex = await Reflex.start(data)
  await reflex.ask('PUT', '/harbour', { body: { users: 'visits', steps: ['pull'] } })
  await reflex.ask('POST', '/harbour', {
    body: { place: 'server', version: '1.0.4', by: 'person', runs: 3 },
  })
  await reflex.stop()
}, 60_000)

// docs/specs/003-system-architecture/architecture.md, "While a new version comes"
describe('a page while an object runs other code than the Worker', { timeout: 30_000 }, () => {
  it.each<[string, Differs]>([
    ['older than the Worker', { built: 1, ofAccounts: false }],
    ['newer than the Worker', { built: Infinity, ofAccounts: false }],
    ['older, that of the accounts as well', { built: 1, ofAccounts: true }],
    ['newer, that of the accounts as well', { built: Infinity, ofAccounts: true }],
  ])('is drawn at once by the code of the object: %s', async (_, differs) => {
    const reflex = await Reflex.start(data, await betweenVersions(differs))
    onTestFinished(reflex.stop)

    const began = Date.now()
    const ask = (path: string, accept: string) => reflex.ask('GET', path, { headers: { accept } })
    const [page, text, project, ofProject] = [
      await ask('/', 'text/html'),
      await ask('/', 'text/markdown'),
      await ask('/harbour', 'text/html'),
      await ask('/harbour', 'text/markdown'),
    ]

    expect([page, text, project, ofProject].map(([status]) => status)).toEqual([200, 200, 200, 200])
    expect(page[1]).toContain('Nothing at all')
    expect(text[1]).toContain('Nothing at all')
    expect(project[1]).toContain('harbour')
    expect(Date.now() - began).toBeLessThan(1000)
  })
})
