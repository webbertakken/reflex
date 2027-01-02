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

const OF_HOSTED = v.looseObject({ durable_objects: v.looseObject({}) })

// docs/specs/003-system-architecture/architecture.md, "At home, or hosted"
describe('the settings of a hosted Reflex', () => {
  const { vars, ...home } = settingsIn('wrangler.jsonc')
  const {
    observability,
    compatibility_flags: flags,
    rules,
    durable_objects: { code_update_strategy: update, ...objects },
    ...others
  } = v.parse(OF_HOSTED, settingsIn('hosted.jsonc'))
  const hosted = { ...others, durable_objects: objects }

  it('are those of one at home, which alone is told that it is there', () => {
    expect(vars).toEqual({ AT_HOME: 'yes' })
    expect(hosted).toEqual(home)
  })

  it('send all files of the Worker along, which `workerd` finds by itself', () => {
    expect(rules).toEqual([{ type: 'ESModule', globs: ['**/*.js'] }])
  })

  it('have it ask a listener as anybody else would, for anybody can name one', () => {
    expect(flags).toEqual(['global_fetch_strictly_public'])
  })

  it('renew an object at once, for no page opens while one runs the former code', () => {
    expect(update).toEqual({ mode: 'immediate' })
  })

  it('keep the log of Reflex, and none that holds the address of who sent something', () => {
    expect(observability).toEqual({ logs: { enabled: true, invocation_logs: false } })
  })
})
