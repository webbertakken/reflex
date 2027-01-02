import { writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { build } from 'rolldown'
import { expect, it, onTestFinished } from 'vitest'
import config from '../rolldown.config.ts'
import { Reflex } from './reflex.ts'

const SETTINGS = {
  name: 'watched',
  main: 'dist/worker.js',
  no_bundle: true,
  compatibility_date: '2026-12-01',
  durable_objects: { bindings: [{ name: 'PROJECT', class_name: 'Watched' }] },
  exports: { Watched: { type: 'durable-object', storage: 'sqlite' } },
}

// docs/specs/004-interface-design/pages.md, "How fast"
it('begins the page of a project before that works out how it stands', async () => {
  const folder = await Reflex.newFolder()
  await writeFile(join(folder, 'wrangler.jsonc'), JSON.stringify(SETTINGS))
  await build({
    ...config,
    cwd: resolve(import.meta.dirname, '..'),
    input: 'smoke/watched-project.ts',
    output: { ...config.output, file: join(folder, 'dist/worker.js') },
  })
  const watched = await Reflex.start(await Reflex.newFolder(), folder)
  onTestFinished(watched.stop)

  const [, did] = await watched.ask('GET', '/')

  expect(JSON.parse(did)).toEqual([
    'it worked out whatHappened',
    'the page is begun',
    'it worked out whole',
  ])
})
