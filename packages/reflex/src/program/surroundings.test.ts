import { describe, expect, it } from 'vitest'
import { Surroundings } from './surroundings.ts'

const { cause, isPipeline, remote, said } = Surroundings

describe('who started a program', () => {
  it.each([
    [{}, 'person'],
    [{ CI: 'false' }, 'person'],
    [{ CI: 'true' }, 'pipeline'],
    [{ TF_BUILD: 'True' }, 'pipeline'],
    [{ JENKINS_URL: 'https://ci.example' }, 'pipeline'],
    [{ AI_AGENT: 'mender' }, 'agent'],
    [{ CLAUDECODE: '1' }, 'agent'],
    [{ CI: 'true', COPILOT_AGENT: '1' }, 'agent'],
    [{ NODE_ENV: 'test' }, 'test'],
    [{ NODE_ENV: 'production' }, 'person'],
    [{ VITEST: 'true', CI: 'true', CLAUDECODE: '1' }, 'test'],
    [{ JEST_WORKER_ID: '1' }, 'test'],
    [{ NODE_TEST_CONTEXT: 'child-v8' }, 'test'],
  ])('is known by %j: %s', (env, expected) => {
    expect(cause(env)).toBe(expected)
  })

  it('is a pipeline as well when an agent or a test runs in one', () => {
    expect(isPipeline({ CI: '1', CLAUDECODE: '1' })).toBe(true)
    expect(isPipeline({ CLAUDECODE: '1' })).toBe(false)
  })
})

describe('what is said of telling', () => {
  it.each([
    [{}, null],
    [{ REFLEX_TELEMETRY: '0' }, 'off'],
    [{ REFLEX_TELEMETRY: 'false' }, 'off'],
    [{ REFLEX_TELEMETRY: '' }, 'off'],
    [{ REFLEX_TELEMETRY: ' Off ' }, 'off'],
    [{ REFLEX_TELEMETRY: ' Print ' }, 'print'],
    [{ REFLEX_TELEMETRY: '1' }, 'on'],
    [{ REFLEX_TELEMETRY: 'print' }, 'print'],
    [{ DO_NOT_TRACK: '1' }, 'off'],
    [{ DO_NOT_TRACK: '0' }, null],
    [{ DO_NOT_TRACK: '1', REFLEX_TELEMETRY: '1' }, 'off'],
  ])('is read from %j: %s', (env, expected) => {
    expect(said(env)).toBe(expected)
  })

  it('is no when it stands behind the command', () => {
    expect(said({ REFLEX_TELEMETRY: '1' }, ['build', '--no-telemetry'])).toBe('off')
    expect(said({ REFLEX_TELEMETRY: '1' }, ['build'])).toBe('on')
  })
})

describe('the address that a pipeline says', () => {
  it.each([
    [{ GITHUB_REPOSITORY: 'studio/harbour' }, 'https://github.com/studio/harbour'],
    [
      { GITHUB_REPOSITORY: 'studio/harbour', GITHUB_SERVER_URL: 'https://git.example' },
      'https://git.example/studio/harbour',
    ],
    [{ CI_PROJECT_URL: 'https://lab.example/a/b' }, 'https://lab.example/a/b'],
    [{}, null],
  ])('is read from %j', (env, expected) => {
    expect(remote(env)).toBe(expected)
  })
})
