import files from 'virtual:files'
import type { PageFiles } from './pages.ts'

/** The typefaces and the script of the page, as they lie in this Worker. */
export const pageFiles: PageFiles = {
  paths: {
    sentences: files.sentences.path,
    mono: files.mono.path,
    script: files.script.path,
    account: files.account.path,
    lines: files.lines.path,
    wayIn: files.wayIn.path,
  },
  at: (path) => {
    const file = Object.values(files).find((one) => one.path === path)
    if (file === undefined) return null
    return {
      type: file.type,
      bytes: Uint8Array.from(atob(file.base64), (one) => one.charCodeAt(0)),
    }
  },
}
