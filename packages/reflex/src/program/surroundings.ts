import type { Cause } from '@reflex/messages'

/** The variables of the environment that a program was started in. */
export type Env = { readonly [name: string]: string | undefined }

/** What the one who runs a program said of telling: docs/specs/009-sending/sending.md, "The switch". */
export type Said = 'on' | 'off' | 'print' | null

const OF_TESTS = ['VITEST', 'JEST_WORKER_ID', 'NODE_TEST_CONTEXT']

/** `AI_AGENT` is what agents agree on, and the others are what each of them sets by itself. */
const OF_AGENTS = [
  'AI_AGENT',
  'AUGMENT_AGENT',
  'CLAUDECODE',
  'CLAUDE_CODE',
  'CODEX_SANDBOX',
  'CODEX_THREAD_ID',
  'COPILOT_AGENT',
  'COPILOT_CLI',
  'CURSOR_AGENT',
  'GEMINI_CLI',
  'JUNIE_DATA',
  'OPENCODE',
  'PI_SESSION_ID',
]

const OF_PIPELINES = [
  'CI',
  'CODEBUILD_BUILD_ID',
  'JENKINS_URL',
  'TEAMCITY_VERSION',
  'TF_BUILD',
] as const

const NO = ['', '0', 'false', 'no', 'off']

/** Whether a variable is there, and does not say no. */
const isSet = (value: string | undefined): boolean =>
  value !== undefined && !NO.includes(value.trim().toLowerCase())

export const Surroundings = {
  isPipeline: (env: Env): boolean => OF_PIPELINES.some((name) => isSet(env[name])),

  /** Who started the program. An agent may work in a pipeline, and a test may run anywhere. */
  cause: (env: Env): Cause => {
    if (env['NODE_ENV'] === 'test' || OF_TESTS.some((name) => isSet(env[name]))) return 'test'
    if (OF_AGENTS.some((name) => isSet(env[name]))) return 'agent'
    return Surroundings.isPipeline(env) ? 'pipeline' : 'person'
  },

  /** What stands in the environment, or behind the command. Whoever says no anywhere is heard. */
  said: (env: Env, args: readonly string[] = []): Said => {
    const told = env['REFLEX_TELEMETRY']
    if (told !== undefined && !isSet(told)) return 'off'
    if (args.includes('--no-telemetry') || isSet(env['DO_NOT_TRACK'])) return 'off'
    if (told === undefined) return null
    return told.trim().toLowerCase() === 'print' ? 'print' : 'on'
  },

  /** The address of the repository as a pipeline says it, for one that has no git. */
  remote: (env: Env): string | null => {
    if (env['GITHUB_REPOSITORY'])
      return `${env['GITHUB_SERVER_URL'] ?? 'https://github.com'}/${env['GITHUB_REPOSITORY']}`
    return env['CI_PROJECT_URL'] ?? null
  },
} as const
