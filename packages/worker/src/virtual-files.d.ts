/** What a page asks for by itself, put into the Worker by `rolldown.config.ts`. */
declare module 'virtual:files' {
  type InWorker = { readonly path: string; readonly type: string; readonly base64: string }

  const files: {
    readonly [name in 'sentences' | 'mono' | 'script' | 'account' | 'lines' | 'wayIn']: InWorker
  }
  export default files
}

/** Which code of each kind of object came with this Worker, and when it was built, put into it by `rolldown.config.ts`. */
declare module 'virtual:versions' {
  const versions: { readonly project: string; readonly accounts: string; readonly built: number }
  export default versions
}
