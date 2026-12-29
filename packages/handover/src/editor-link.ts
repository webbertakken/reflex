import type { CodeHome } from '@reflex/ledger'
import type { StackPlace } from '@reflex/lines'

type At = (path: string, line: number) => string

/** A path of Windows begins with its disk, and an address with a slash. */
const inAddress = (path: string): string =>
  encodeURI(path.startsWith('/') ? path : `/${path.replaceAll('\\', '/')}`)

const OPENS: Readonly<Record<CodeHome['editor'], At>> = {
  vscode: (path, line) => `vscode://file${inAddress(path)}:${line}`,
  zed: (path, line) => `zed://file${inAddress(path)}:${line}`,
  webstorm: (path, line) => `webstorm://open?file=${encodeURIComponent(path)}&line=${line}`,
}

/** What opens a place in the editor of whoever reads, or null while nobody told where the code lies. */
export const editorLink = (
  { folders: [first], editor }: CodeHome,
  { folder, file, line }: Pick<StackPlace, 'folder' | 'file' | 'line'>,
): string | null => {
  const at = folder ?? first
  return at === undefined ? null : OPENS[editor](`${at}/${file}`, line)
}
