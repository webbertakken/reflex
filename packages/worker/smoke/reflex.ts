import { execFileSync, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { cp, mkdtemp, readdir, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { build } from 'rolldown'
import * as v from 'valibot'
import config from '../rolldown.config.ts'

const worker = resolve(import.meta.dirname, '..')

/**
 * Where it is built, a folder for each file of tests. In one that they share, a Reflex that starts
 * while another file builds may read half a Worker, and then it answers nothing.
 */
const built = mkdtemp(join(tmpdir(), 'reflex-'))

/**
 * The runtime itself. What npm calls `workerd` only starts it, and is gone before it is: then its
 * databases are still in use.
 */
const workerd = execFileSync(process.execPath, ['-p', "require('workerd').default"], {
  cwd: worker,
  encoding: 'utf8',
}).trim()

/** What whoever runs a hosted one shows. */
const KEY = 'the key of who runs it'

const shown = (key: string) => ({ authorization: `Bearer ${key}` })

type Asked = { readonly body?: unknown; readonly headers?: Record<string, string> }

/** Reflex as somebody runs it: built, started and asked, with nothing of it replaced. */
export const Reflex = {
  build: async (): Promise<void> => {
    const folder = await built
    const file = join(folder, 'dist/worker.js')
    await build({ ...config, cwd: worker, output: { ...config.output, file } })
    await cp(join(worker, 'wrangler.jsonc'), join(folder, 'wrangler.jsonc'))
  },

  /** The runtime by itself, and the Worker once it is built, for whatever starts them in another way. */
  runtime: workerd,
  workerFile: async (): Promise<string> => join(await built, 'dist/worker.js'),

  newFolder: () => mkdtemp(join(tmpdir(), 'reflex-')),

  /** The database of the only object of this kind in this data, once Reflex has stopped. */
  onlyOneIn: async (data: string, kind: 'Project' | 'Accounts'): Promise<DatabaseSync> => {
    const folder = join(data, `reflex-${kind}`)
    const files = (await readdir(folder)).filter((file) => /^[\da-f]+\.sqlite$/.test(file))
    return new DatabaseSync(join(folder, String(files)))
  },

  /** Signs mona in without GitHub, which no test may ask anything, once Reflex has stopped. */
  signIn: async (data: string, { isLetIn }: { readonly isLetIn: boolean }) => {
    const [token, ends] = ['a1'.repeat(32), Date.now() + 60_000]
    const digest = createHash('sha256').update(token).digest('hex')
    const kept = await Reflex.onlyOneIn(data, 'Accounts')
    kept
      .prepare(
        'INSERT INTO sessions (digest, browser, person, name, ends, until) VALUES (?, ?, ?, ?, ?, ?)',
      )
      .run(digest, digest, 583231, 'mona', ends, ends)
    if (isLetIn) kept.exec("INSERT INTO people SELECT id, 583231, 'mona', 0 FROM accounts")
    kept.close()
    return { name: '__Host-reflex-session', value: token, secure: true, httpOnly: true }
  },

  /** The same Worker as a hosted one, in a folder of its own. */
  hostedIn: (folder: string, vars: Readonly<Record<string, string>> = {}): Promise<void> =>
    Reflex.toldIn(folder, { REFLEX_KEY: KEY, ...vars }),

  /** The same Worker in a folder of its own, which is told something else when it starts. */
  toldIn: async (folder: string, vars: Readonly<Record<string, string>>): Promise<void> => {
    const home = await readFile(join(worker, 'wrangler.jsonc'), 'utf8')
    const told = home.replace('{ "AT_HOME": "yes" }', JSON.stringify(vars))
    if (told === home) throw new Error('wrangler.jsonc does not say that it is at home')

    await writeFile(join(folder, 'wrangler.jsonc'), told)
    await cp(join(await built, 'dist'), join(folder, 'dist'), { recursive: true })
  },

  /** Starts it on the data in this folder, and gives it back once it listens. */
  start: async (data: string, folder?: string) => {
    const args = [
      'serve',
      folder ?? (await built),
      '--data-dir',
      data,
      '-s',
      'http=127.0.0.1:0',
      '--control-fd=1',
    ]
    const child = spawn(workerd, args)
    const stopped = once(child, 'exit')
    const said: string[] = []

    const port = await new Promise<string>((listens, fails) => {
      for (const stream of [child.stdout, child.stderr]) {
        stream.setEncoding('utf8').on('data', (text: string) => {
          said.push(text)
          const [, told] = /"port":(\d+)/.exec(text) ?? []
          if (told !== undefined) listens(told)
        })
      }
      child.on('exit', () => fails(new Error(`it stopped: ${said.join('')}`)))
    })

    const stop = async (): Promise<void> => {
      child.kill('SIGTERM')
      await stopped
    }

    const address = `http://127.0.0.1:${port}`
    return {
      address,

      /** Asks something of it, and gives the status and the words of its answer. */
      ask: async (method: string, path: string, { body, headers = {} }: Asked = {}) => {
        const sent = body === undefined || typeof body === 'string' ? body : JSON.stringify(body)
        const answer = await fetch(`${address}${path}`, { method, body: sent ?? null, headers })
        return [answer.status, await answer.text()] as const
      },

      /** Opens the account `mona` in it, as whoever runs it, and gives what shows each of its keys. */
      openAccount: async () => {
        const answer = await fetch(`${address}/mona`, {
          method: 'PUT',
          headers: shown(KEY),
        })
        const { makers, sites } = v.parse(
          v.object({ makers: v.string(), sites: v.string() }),
          await answer.json(),
        )
        return { keys: { makers, sites }, makers: shown(makers), sites: shown(sites) }
      },

      /** All that it wrote down until now. */
      said: () => said.join(''),

      pid: Number(child.pid),

      stop,
    }
  },
} as const
