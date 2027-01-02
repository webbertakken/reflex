import { resolve } from 'node:path'
import { build, type OutputChunk } from 'rolldown'
import { beforeAll, describe, expect, it } from 'vitest'
import config from '../rolldown.config.ts'

/** The files that are read as it starts, and not only once somebody asks for more. */
const readAtStart = (files: ReadonlyMap<string, OutputChunk>): readonly OutputChunk[] => {
  const read = new Set(['worker.js'])
  for (const name of read) files.get(name)?.imports.forEach((one) => read.add(one))
  return [...read].flatMap((name) => files.get(name) ?? [])
}

// docs/specs/003-system-architecture/architecture.md, "One Worker"
describe('a Worker or an object that starts anew', () => {
  let read: readonly OutputChunk[] = []

  beforeAll(async () => {
    const cwd = resolve(import.meta.dirname, '..')
    const { output } = await build({ ...config, cwd, write: false })
    read = readAtStart(
      new Map(output.flatMap((one) => (one.type === 'chunk' ? [[one.fileName, one]] : []))),
    )
  })

  it('reads no page, for a message and an object never need one', () => {
    const parts = read.flatMap(({ moduleIds }) => moduleIds)

    for (const its of ['project', 'accounts', 'door'])
      expect(parts.some((part) => part.endsWith(`/worker/src/${its}.ts`))).toBe(true)
    expect(parts.filter((part) => /\/packages\/page\/|virtual:files/.test(part))).toEqual([])
  })

  it('reads a third of Reflex at most', () => {
    const bytes = read.reduce((sum, { code }) => sum + code.length, 0)

    expect(bytes).toBeLessThan(330_000)
  })
})
