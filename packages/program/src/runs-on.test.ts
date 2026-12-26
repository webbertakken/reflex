import { Version } from '@reflex/problems'
import { describe, expect, it } from 'vitest'
import { PLATFORMS, RunsOn } from './runs-on.ts'

const on = (platform: string, release: string, versions = {}) =>
  RunsOn.of({ platform, release, versions: { node: '26.15.1', ...versions } }, PLATFORMS)

describe('what a program runs on', () => {
  it.each([
    ['linux', '6.8.0-45-generic', { linux: '6.8.0' }],
    ['linux', '5.15.153.1-microsoft-standard-WSL2', { linux: '5.15.153' }],
    ['darwin', '24.1.0', { macos: '15' }],
    ['darwin', '25.0.0', { macos: '26' }],
    ['win32', '10.0.22631', { windows: '10.0.22631' }],
    ['linux', 'made-at-home', { linux: null }],
    ['freebsd', '14.1-RELEASE', {}],
  ])('is said of %s %s', (platform, release, system) => {
    expect(on(platform, release)).toEqual({ ...system, node: '26.15.1' })
  })

  it('has numbers that Reflex takes', () => {
    const versions = Object.values(on('linux', '6.8.0-45-generic'))

    expect(versions.every((version) => Version.isName(String(version)))).toBe(true)
  })

  it('is Bun and not the Node that Bun says it is like', () => {
    expect(on('win32', '10.0.22631', { bun: '1.4.5' })).toEqual({
      windows: '10.0.22631',
      bun: '1.4.5',
    })
  })

  it('leaves out what the vocabulary does not have', () => {
    const runtime = { platform: 'linux', release: '6.8.0', versions: {} }

    expect(RunsOn.of(runtime, ['node'])).toEqual({ node: null })
    expect(RunsOn.of(runtime, [])).toEqual({})
  })
})
