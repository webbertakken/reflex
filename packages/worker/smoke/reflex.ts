import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { cp, mkdtemp, readdir, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { build } from 'rolldown'
import config from '../rolldown.config.ts'

const worker = resolve(import.meta.dirname, '..')

/**
 * The runtime itself. What npm calls `workerd` only starts it, and is gone before it is: then its
 * databases are still in use.
 */
const workerd = execFileSync(process.execPath, ['-p', "require('workerd').default"], {
  cwd: worker,
  encoding: 'utf8',
}).trim()

type Asked = { readonly body?: unknown; readonly headers?: Record<string, string> }

/** Reflex as somebody runs it: built, started and asked, with nothing of it replaced. */
export const Reflex = {
  build: () => build({ ...config, cwd: worker }),

  newFolder: () => mkdtemp(join(tmpdir(), 'reflex-')),

  /** The database of the only product in this data, once Reflex has stopped. */
  onlyProductIn: async (data: string): Promise<DatabaseSync> => {
    const folder = join(data, 'reflex-Product')
    const files = (await readdir(folder)).filter((file) => /^[\da-f]+\.sqlite$/.test(file))
    return new DatabaseSync(join(folder, String(files)))
  },

  /** The same Worker in a folder of its own, which is told something else when it starts. */
  toldIn: async (folder: string, vars: Readonly<Record<string, string>>): Promise<void> => {
    const home = await readFile(join(worker, 'wrangler.jsonc'), 'utf8')
    const told = home.replace('{ "AT_HOME": "yes" }', JSON.stringify(vars))
    if (told === home) throw new Error('wrangler.jsonc does not say that it is at home')

    await writeFile(join(folder, 'wrangler.jsonc'), told)
    await cp(join(worker, 'dist'), join(folder, 'dist'), { recursive: true })
  },

  /** Starts it on the data in this folder, and gives it back once it listens. */
  start: async (data: string, folder = worker) => {
    const args = ['serve', folder, '--data-dir', data, '-s', 'http=127.0.0.1:0', '--control-fd=1']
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

      /** All that it wrote down until now. */
      said: () => said.join(''),

      pid: Number(child.pid),

      stop,
    }
  },
} as const
