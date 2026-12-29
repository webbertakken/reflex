import { describe, expect, it } from 'vitest'
import { SourcesTold } from './sources-told.ts'

const read = (told: unknown) => SourcesTold.read(JSON.stringify(told))

describe('what the makers say of their sources', () => {
  it('is which of them stay, where the code lies, and what opens it', () => {
    const told = { lasting: ['api', 'jobs'], folder: '/home/ada/harbour', editor: 'zed' }

    expect(read(told)).toEqual({ read: told })
    expect(read({})).toEqual({ read: { lasting: [], folder: null, editor: 'vscode' } })
    expect(['zed', 'webstorm', 'of a newer Reflex'].map(SourcesTold.editorIn)).toEqual([
      'zed',
      'webstorm',
      'vscode',
    ])
    expect(read({ folder: 'C:\\code\\harbour' })).toHaveProperty('read')
  })

  it.each([
    [{ lasting: [''] }, 'lasting.0 has to be 1 to 200 characters'],
    [
      { folder: 'harbour' },
      'folder has to be a whole path without a slash at its end, such as /home/ada/harbour',
    ],
    [
      { folder: '/harbour/' },
      'folder has to be a whole path without a slash at its end, such as /home/ada/harbour',
    ],
    [{ editor: 'ed' }, 'editor has to be vscode, zed or webstorm'],
    [{ colour: 'red' }, 'it has an unknown field'],
  ])('is refused as %j', (told, refused) => {
    expect(read(told)).toEqual({ refused })
  })
})
