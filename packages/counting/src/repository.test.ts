import { describe, expect, it } from 'vitest'
import { Repository } from './repository.ts'

// docs/specs/009-sending/tool.md, "The address of a repository": any change makes repositories look new.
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
    ['https://www.github.com/studio/harbour'],
    ['https://github.com//studio/harbour'],
    ['ssh://git@ssh.github.com:443/studio/harbour.git'],
    // What somebody with two accounts calls the host of one of them.
    ['git@github.com-work:studio/harbour.git'],
    ['git@github-work:studio/harbour.git'],
    ['git@github:studio/harbour.git'],
    [' https://github.com/studio/harbour.git\n'],
  ])('is the same one for %j', (remote) => {
    expect(Repository.address(remote)).toBe('github.com/studio/harbour')
  })

  it.each([
    ['ssh://git@altssh.gitlab.com:443/studio/harbour.git', 'gitlab.com/studio/harbour'],
    ['git@gitlab_work:studio/harbour.git', 'gitlab.com/studio/harbour'],
    ['ssh://git@altssh.bitbucket.org:443/studio/harbour.git', 'bitbucket.org/studio/harbour'],
    ['git@bitbucket-work:studio/harbour.git', 'bitbucket.org/studio/harbour'],
    ['git@git.example:/srv/git/harbour.git', 'git.example/srv/git/harbour'],
    ['ssh://git@git.example/srv/git/harbour.git', 'git.example/srv/git/harbour'],
  ])('is that of the web for %j', (remote, address) => {
    expect(Repository.address(remote)).toBe(address)
  })

  it.each([
    ['https://studio@dev.azure.com/studio/Ports/_git/Harbour'],
    ['git@ssh.dev.azure.com:v3/studio/Ports/Harbour'],
    ['studio@vs-ssh.visualstudio.com:v3/studio/Ports/Harbour'],
    ['https://studio.visualstudio.com/Ports/_git/Harbour'],
    ['https://studio.visualstudio.com/DefaultCollection/Ports/_git/Harbour'],
  ])('is the same one at Azure for %j', (remote) => {
    expect(Repository.address(remote)).toBe('dev.azure.com/studio/ports/_git/harbour')
  })

  it.each([
    ['https://dev.azure.com/studio/_git/Harbour'],
    ['https://studio.visualstudio.com/_git/Harbour'],
    ['git@ssh.dev.azure.com:v3/studio/Harbour/Harbour'],
  ])('knows a repository at Azure with the name of its project, as in %j', (remote) => {
    expect(Repository.address(remote)).toBe('dev.azure.com/studio/harbour/_git/harbour')
  })

  it.each([
    ['https://github.example/studio/harbour', 'github.example/studio/harbour'],
    ['https://github.studio.example/studio/harbour', 'github.studio.example/studio/harbour'],
    ['git@gitserver:studio/harbour.git', 'gitserver/studio/harbour'],
    ['https://github.com-work.example/studio/harbour', 'github.com-work.example/studio/harbour'],
  ])('leaves a host of somebody as it is in %j', (remote, address) => {
    expect(Repository.address(remote)).toBe(address)
  })

  it('keeps every group that a repository is in', () => {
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
    ['https://github.com//'],
    ['git@github.com:/'],
    ['https://'],
    ['harbour'],
  ])('is none for %j, which is on no network', (remote) => {
    expect(Repository.address(remote)).toBeNull()
  })
})

const folder = (root: string, at: string) =>
  Repository.folder('github.com/studio/harbour', root, at)

describe('the address of a folder', () => {
  it('has the path of the folder behind that of the repository, in small letters', () => {
    expect(folder('/work/Harbour', '/work/Harbour/ships/Tug')).toBe(
      'github.com/studio/harbour/ships/tug',
    )
  })

  it('is the same one on Windows', () => {
    expect(folder('C:/work/harbour', String.raw`c:\work\harbour\ships\Tug`)).toBe(
      'github.com/studio/harbour/ships/tug',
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
