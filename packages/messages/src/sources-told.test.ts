import { describe, expect, it } from 'vitest'
import { SourcesTold } from './sources-told.ts'

const read = (told: unknown) => SourcesTold.read(JSON.stringify(told))

describe('what the makers say of their sources', () => {
  it('is which of them stay, and where the code lies', () => {
    const told = { lasting: ['api', 'jobs'], folder: '/home/ada/harbour' }

    expect(read(told)).toEqual({ read: told })
    expect(read({})).toEqual({ read: { lasting: [], folder: null } })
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
    [{ colour: 'red' }, 'it has an unknown field'],
  ])('is refused as %j', (told, refused) => {
    expect(read(told)).toEqual({ refused })
  })
})
