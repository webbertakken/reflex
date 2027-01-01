import { describe, expect, it } from 'vitest'
import { PageName } from './page-name.ts'

const nameOf = PageName.by({ names: [], groups: [] })

// docs/specs/006-counting/names.md, "A page"
describe('the name of a page', () => {
  it('is looked up once in all names, whichever part of a page asks', () => {
    const names = { names: [], groups: [] }

    expect(PageName.by(names)).toBe(PageName.by(names))
    expect(PageName.ofKind(names)).toBe(PageName.ofKind(names))
  })

  it('is the best that the words of its path say', () => {
    const paths = {
      '/': 'Home',
      '/tools/knots-to-metres-helper/': 'Knots to metres helper',
      '/notes/harbours/deep_water/': 'Deep water',
      '/notes/caf%C3%A9': 'Café',
      '/notes/100%': '100%',
      '/notes/-': '-',
      '/news': 'Overview',
      '/news/': 'Overview',
      '/room/[code]': 'One of them',
      '/room/[code]/guests': 'Guests',
      '/scraps/b5413d9a8bcb3644974d719393179b74': 'Number b5413d9',
    }

    expect(Object.keys(paths).map((path) => nameOf('page', path))).toEqual(Object.values(paths))
    expect(['/', '/news', '/quick-play'].map((path) => nameOf('part', path))).toEqual([
      'Home',
      'News',
      'Quick play',
    ])
  })

  it('is that of its part where it has none and stands alone', () => {
    const alone = PageName.alone({ names: [], groups: [] })

    expect(['/news/', '/room/[code]', '/room/[code]/guests'].map(alone)).toEqual([
      'News',
      'Room',
      'Guests',
    ])
  })

  it('is what its makers call it, when they mean that page alone', () => {
    const called = PageName.by({
      names: [
        { events: [['visit', 'page', '/tools/knots/']], name: 'Knots to metres', means: 'It.' },
        { events: [['visit', 'page']], name: 'Pages: [type]', means: 'Each.' },
        {
          events: [
            ['visit', 'page', '/help'],
            ['visit', 'page', '/help/ropes'],
          ],
          name: 'Help',
          means: 'All of it.',
        },
        { events: [['tool', 'used', '/news']], name: 'A tool', means: 'No page.' },
      ],
      groups: [],
    })

    const byItsPath = PageName.by({
      names: [
        { events: [['visit', 'page', '/quay/home']], name: 'Page · /quay/home', means: 'It.' },
      ],
      groups: [],
    })
    expect(byItsPath('page', '/quay/home')).toBe('Home')

    expect(called('page', '/tools/knots/')).toBe('Knots to metres')
    expect(called('page', '/help/ropes')).toBe('Ropes')
    expect(called('page', '/news')).toBe('Overview')
  })

  it('is for a kind of event what its makers call it alone, without the name that it is of', () => {
    const means = 'It.'
    const called = PageName.ofKind({
      names: [
        { events: [['visit', 'page', '/tools/knots/']], name: 'Knots to metres', means },
        { events: [['arrival', 'from']], name: 'Visits by source', means },
        { events: [['arrival', 'from', 'no word of it']], name: 'Direct', means },
        {
          events: [['arrival', 'from', 'BigSearch']],
          name: 'Visits by source · The search',
          means,
        },
        { events: [['arrival', 'from', 'aMail']], name: 'Mail: [type]', means },
        { events: [['arrival', 'from', 'OldNews']], name: 'Visits by source · Old News', means },
      ],
      groups: [],
    })

    expect(called(['arrival', 'from', 'no word of it'])).toBe('Direct')
    expect(called(['arrival', 'from', 'BigSearch'])).toBe('The search')
    expect(called(['arrival', 'from', 'aMail'])).toBe('a mail')
    // It says the word of the event again, so that is read as any other.
    expect(called(['arrival', 'from', 'OldNews'])).toBe('old news')
    expect(called(['tool', 'used', 'knots'])).toBe('Knots to metres')
    expect(called(['app', 'viewed', '/quay/cranes'])).toBe('Cranes')
    expect(called(['app', 'viewed', '/quay/[code]'])).toBe('Quay')
    expect(called(['arrival', 'from'])).toBeUndefined()
  })

  it('is that of its part for the first page of one, where nothing else says which', () => {
    const alone = PageName.alone({ names: [], groups: [] })

    expect(['/', '/news/', '/news/storm'].map(alone)).toEqual(['Home', 'News', 'Storm'])
  })

  it('says where in its part a page is, as far as that has words', () => {
    expect(
      ['/', '/news', '/news/storm', '/notes/home-port/cranes/hook', '/room/[code]/guests'].map(
        PageName.within,
      ),
    ).toEqual([null, null, null, 'home port, cranes', null])
  })
})
