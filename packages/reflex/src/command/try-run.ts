import { run, type Around } from './run.ts'

export const map = { version: 3, sources: ['src/a.ts'], mappings: 'AAAA' }
const withCode = { ...map, names: [], sourcesContent: ['a secret'] }
const whole = JSON.stringify(withCode)
export const sections = [{ offset: { line: 0, column: 9 }, map }]
const inSections = JSON.stringify({
  version: 3,
  sections: sections.map((one) => ({ ...one, map: withCode })),
})

export const measurements = [{ group: 'Speed', name: 'Starting', is: 212 }]

/** What is in each file of what was measured. */
const rounds: Readonly<Record<string, unknown>> = {
  'round.json': { speed: 0.4, measurements },
  'history.json': Array.from({ length: 101 }, () => ({ commit: 'abcdef1', at: 'then' })),
  'words.json': 'fast',
  'mine.json': { pushed: false, measurements },
}

const git: Readonly<Record<string, string>> = {
  'rev-parse HEAD': 'abcdef1',
  'rev-parse --is-shallow-repository': 'false',
  'rev-parse --verify --quiet origin/main': 'abcdef1',
  'show -s --format=%cI abcdef1': '2026-12-08T21:14:03+01:00',
  'rev-list --first-parent --count abcdef1': '417',
  'merge-base --is-ancestor abcdef1 origin/main': '',
  'status --porcelain --untracked-files=no': '',
}

/** What is in each folder on this machine. */
const maps: Readonly<Record<string, readonly { file: string; text: string }[]>> = {
  dist: [
    { file: 'main.js', text: whole },
    { file: 'assets/ticket.js', text: whole },
  ],
  one: [{ file: 'main.js', text: whole }],
  sections: [{ file: 'main.js', text: inSections }],
  wrong: [{ file: 'main.js', text: 'no map' }],
}

export type Answered =
  | readonly [status: number, words: string, again?: number, type?: string]
  | null

/** The tool, with a Reflex that answers this in turn, and null when it is away. */
export const using = (
  answers: readonly Answered[] = [[200, 'It is so.\n']],
  env: Around['env'] = {},
) => {
  const [asked, said, complained, waited]: [Request[], string[], string[], number[]] = [
    [],
    [],
    [],
    [],
  ]
  /** What stands in each file that it wrote. */
  const written = new Map<string, string>()
  /** The notes that wait on this machine, by their files. */
  const waiting = new Map<string, string>()
  const around: Around = {
    waiting: {
      keep: async (text) => {
        if (env['HOME'] === '/no') throw new Error('no such folder')
        waiting.set(`${waiting.size + 1}.json`, text)
      },
      all: async () => [...waiting].map(([file, text]) => ({ file, text })),
      drop: async (file) => void waiting.delete(file),
    },
    env,
    version: '1.4.2',
    zone: 'Asia/Tokyo',
    ask: async (request) => {
      const [status, words, again, type] = answers[asked.push(request) - 1] ?? [0, '']
      if (status === 0) throw new Error('nobody is there')
      return new Response(words || null, {
        status,
        headers: {
          ...(again !== undefined && { 'retry-after': `${again}` }),
          ...(type !== undefined && { 'content-type': type }),
        },
      })
    },
    piped: async () => '- One of two.\n- The other.\n',
    mapsIn: async function* (folder) {
      if (folder === 'gone') throw new Error('no such folder')
      yield* maps[folder] ?? []
    },
    writtenIn: async (file, what) => {
      if (file === 'gone.ts') throw new Error('no such file')
      if (file === 'empty.ts') return undefined
      if (what === 'rounds') return rounds[file]
      return what === 'names' ? { names: [] } : { users: 'visits' }
    },
    bytesIn: async (file) => {
      if (file.startsWith('gone.')) throw new Error('no such file')
      return btoa(file)
    },
    write: async (file, bytes) => {
      if (file.startsWith('/no/')) throw new Error('no such folder')
      written.set(file, new TextDecoder().decode(bytes))
    },
    git: async (...words) => git[words.join(' ')] ?? null,
    say: (words) => said.push(words),
    complain: (words) => complained.push(words),
    wait: async (time) => waited.push(time),
    nameOfItsOwn: () => 'agent-7f3a',
    now: () => 0,
    has: async () => false,
    start: async () => '0',
    steps: async () => '',
  }
  return {
    asked,
    said,
    complained,
    waited,
    written,
    waiting,
    reflex: (...args: string[]) => run(args, around),
    /** What was asked last, in one line. */
    last: async () => {
      const request = asked.at(-1)
      return `${request?.method} ${request?.url} ${await request?.text()}`.trim()
    },
  }
}
