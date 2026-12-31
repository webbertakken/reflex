/**
 * The part of `fetch` that tells Reflex something, so that one of any runtime fits, such as that of
 * the binding of another Worker: docs/specs/009-sending/server.md, "A Worker".
 */
export type Fetching = (
  address: string,
  init: {
    readonly method: 'POST'
    readonly headers: Record<string, string>
    readonly body: string
    readonly redirect: 'manual'
    readonly signal: AbortSignal
  },
) => Promise<Pick<Response, 'ok' | 'status' | 'text'>>
