import { readFileSync } from 'node:fs'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'

/** One of the two files that say what a Reflex is made of. They hold comments and last commas. */
const settingsIn = (file: string): Record<string, unknown> => {
  const text = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')
  return v.parse(
    v.record(v.string(), v.unknown()),
    JSON.parse(text.replaceAll(/^\s*\/\/.*$/gm, '').replaceAll(/,(?=\s*[}\]])/g, '')),
  )
}

// docs/specs/003-system-architecture/architecture.md, "At home, or hosted"
describe('the settings of a hosted Reflex', () => {
  const { vars, ...home } = settingsIn('wrangler.jsonc')
  const { observability, ...hosted } = settingsIn('hosted.jsonc')

  it('are those of one at home, which alone is told that it is there', () => {
    expect(vars).toEqual({ AT_HOME: 'yes' })
    expect(hosted).toEqual(home)
  })

  it('keep the log of Reflex, and none that holds the address of who sent something', () => {
    expect(observability).toEqual({ logs: { enabled: true, invocation_logs: false } })
  })
})
