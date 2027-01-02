import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { chmod, copyFile, cp, mkdir, mkdtemp, readFile, symlink } from 'node:fs/promises'
import type { IncomingMessage } from 'node:http'
import { request } from 'node:https'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { text } from 'node:stream/consumers'
import { Reflex } from './reflex.ts'

const image = resolve(import.meta.dirname, '../image')

type Asked = { readonly body?: unknown; readonly key?: string }

/** Reflex at home with keys, as its image starts it, in a folder that is laid out as the one in there. */
export const Started = {
  newFolder: async (): Promise<string> => {
    const folder = await mkdtemp(join(tmpdir(), 'reflex-image-'))
    for (const file of ['reflex.capnp', 'start.sh'])
      await copyFile(join(image, file), join(folder, file))
    await cp(await Reflex.workerFiles(), folder, { recursive: true })
    await symlink(Reflex.runtime, join(folder, 'workerd'))
    await chmod(join(folder, 'start.sh'), 0o755)
    await mkdir(join(folder, 'data'))
    return folder
  },

  /** Starts it with only these variables, and gives it back once it listens, or what it said once it is gone. */
  in: async (folder: string, vars: Readonly<Record<string, string>>) => {
    const child = spawn(
      join(folder, 'start.sh'),
      ['--socket-addr', 'https=127.0.0.1:0', '--control-fd=1'],
      { env: { PATH: String(process.env['PATH']), ...vars } },
    )
    const ended = once(child, 'exit')
    let said = ''

    const port = await new Promise<string | null>((listens) => {
      for (const stream of [child.stdout, child.stderr]) {
        stream.setEncoding('utf8').on('data', (more: string) => {
          said += more
          const [, told] = /"port":(\d+)/.exec(said) ?? []
          if (told !== undefined) listens(told)
        })
      }
      child.on('close', () => listens(null))
    })

    return {
      isUp: port !== null,

      said: () => said,

      /** Asks it over HTTPS by this name, and trusts its own certificate alone. */
      ask: async (method: string, path: string, { body, key }: Asked = {}, name = 'localhost') => {
        const certificate = await readFile(join(folder, 'data/https/certificate.pem'))
        const asked = request({
          host: '127.0.0.1',
          port,
          method,
          path,
          ca: certificate,
          servername: /^[\d.]+$/.test(name) ? '' : name,
          headers: {
            host: `${name}:${port}`,
            ...(key === undefined ? {} : { authorization: `Bearer ${key}` }),
          },
          agent: false,
        })
        const answer = await new Promise<IncomingMessage>((answers, fails) => {
          asked.once('response', answers).once('error', fails)
          asked.end(body === undefined ? undefined : JSON.stringify(body))
        })
        return [answer.statusCode, await text(answer)] as const
      },

      stop: async (signal: 'SIGTERM' | 'SIGKILL' = 'SIGTERM'): Promise<void> => {
        child.kill(signal)
        await ended
      },
    }
  },
} as const
