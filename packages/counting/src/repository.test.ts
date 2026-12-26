import { describe, expect, it } from 'vitest'
import { Repository } from './repository.ts'

// docs/specs/009-sending/tool.md, "The address of a repository": any change makes projects look new.
describe('the address of a repository', () => {
  it.each([
    ['https://github.com/Studio/Harbour.git'],
    ['https://github.com/studio/harbour'],
    ['https://github.com/studio/harbour/'],
    ['http://github.com/studio/harbour'],
    ['https://somebody:secret@github.com/studio/harbour.git'],
    ['https://github.com:443/studio/harbour.git'],
    ['git@github.com:studio/harbour.git'],
    ['github.com:studio/harbour.git'],
    ['ssh://git@github.com/studio/harbour.git'],
    ['ssh://git@github.com:22/studio/harbour.git'],
    ['git://github.com/studio/harbour.git'],
    ['git+ssh://git@github.com/studio/harbour.git'],
    [' https://github.com/studio/harbour.git\n'],
  ])('is the same one for %j', (remote) => {
    expect(Repository.address(remote)).toBe('github.com/studio/harbour')
  })

  it('keeps every group that a project is in', () => {
    expect(Repository.address('git@git.example:sea/north/harbour.git')).toBe(
      'git.example/sea/north/harbour',
    )
  })

  it.each([
    [''],
    ['/home/somebody/harbour'],
    ['../harbour.git'],
    ['file:///home/somebody/harbour'],
    [String.raw`C:\Users\somebody\harbour`],
    ['C:/Users/somebody/harbour'],
    ['https://github.com'],
    ['https://'],
    ['harbour'],
  ])('is none for %j, which is on no network', (remote) => {
    expect(Repository.address(remote)).toBeNull()
  })
})

const folder = (root: string, at: string) =>
  Repository.folder('github.com/studio/harbour', root, at)

describe('the address of a folder', () => {
  it('has the path of the folder behind that of the repository', () => {
    expect(folder('/work/harbour', '/work/harbour/ships/Tug')).toBe(
      'github.com/studio/harbour/ships/Tug',
    )
  })

  it('is the same one on Windows', () => {
    expect(folder('C:/work/harbour', String.raw`C:\work\harbour\ships\Tug`)).toBe(
      'github.com/studio/harbour/ships/Tug',
    )
  })

  it('is that of the repository for its first folder', () => {
    expect(folder('/work/harbour', '/work/harbour')).toBe('github.com/studio/harbour')
    expect(folder('/work/harbour/', '/work/harbour/')).toBe('github.com/studio/harbour')
  })

  it.each([['/work/harbour-two'], ['/work'], ['/elsewhere']])('is none for %s', (at) => {
    expect(folder('/work/harbour', at)).toBeNull()
  })
})
