import { describe, expect, it } from 'vitest'
import { editorLink } from './editor-link.ts'

const place = { folder: null, file: 'src/a b.ts', line: 7 }

describe('the way to an editor', () => {
  it.each([
    ['vscode', 'vscode://file/code/src/a%20b.ts:7'],
    ['zed', 'zed://file/code/src/a%20b.ts:7'],
    ['webstorm', 'webstorm://open?file=%2Fcode%2Fsrc%2Fa%20b.ts&line=7'],
  ] as const)('is an address of %s', (editor, address) => {
    expect(editorLink({ folders: ['/code'], editor }, place)).toBe(address)
  })

  it('takes a folder of Windows, and is not there without a folder', () => {
    expect(editorLink({ folders: ['C:\\code'], editor: 'zed' }, place)).toBe(
      'zed://file/C:/code/src/a%20b.ts:7',
    )
    expect(editorLink({ folders: [], editor: 'zed' }, place)).toBeNull()
  })

  it('leads into the copy of the code that wrote the line', () => {
    const inCopy = { ...place, folder: '/copy' }
    expect(editorLink({ folders: ['/code', '/copy'], editor: 'zed' }, inCopy)).toBe(
      'zed://file/copy/src/a%20b.ts:7',
    )
  })
})
