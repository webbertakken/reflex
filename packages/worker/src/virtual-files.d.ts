/** What a page asks for by itself, put into the Worker by `rolldown.config.ts`. */
declare module 'virtual:files' {
  type InWorker = { readonly path: string; readonly type: string; readonly base64: string }

  const files: {
    readonly [name in 'sentences' | 'mono' | 'script' | 'account' | 'lines' | 'wayIn']: InWorker
  }
  export default files
}
