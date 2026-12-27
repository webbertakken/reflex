import { once } from 'node:events'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'

/** What a site answers to a request from this IP address. */
type Answers = (request: Request, from: string) => Promise<Response>

const requestOf = async (asked: IncomingMessage): Promise<Request> => {
  const { method = 'GET', url, headers } = asked
  const body = Buffer.concat(await asked.toArray())
  return new Request(new URL(`${url}`, `http://${headers.host}`), {
    method,
    headers: Object.entries(headers).map(([name, value]) => [name, String(value)]),
    body: body.length === 0 ? null : body,
  })
}

const send = async (answer: Response, to: ServerResponse): Promise<void> => {
  to.writeHead(answer.status, {
    ...Object.fromEntries(answer.headers),
    'set-cookie': answer.headers.getSetCookie(),
  })
  to.end(new Uint8Array(await answer.arrayBuffer()))
}

/** A site on a plain server of Node. */
export const Site = {
  start: async (answers: Answers) => {
    const server = createServer((asked, to) => {
      void requestOf(asked)
        .then((request) => answers(request, `${asked.socket.remoteAddress}`))
        .then((answer) => send(answer, to))
    })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const at = server.address()

    return {
      address: `http://127.0.0.1:${typeof at === 'object' ? at?.port : at}`,
      stop: async (): Promise<void> => {
        const closed = once(server, 'close')
        server.close()
        server.closeAllConnections()
        await closed
      },
    }
  },
} as const
