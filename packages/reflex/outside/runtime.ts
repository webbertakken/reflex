import { release } from 'node:os'
import process from 'node:process'
import type { Runtime } from '../src/program/runs-on.ts'

export const runtime = (): Runtime => ({
  platform: process.platform,
  release: release(),
  versions: { node: process.versions.node, bun: process.versions['bun'] },
})
