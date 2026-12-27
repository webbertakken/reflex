import { describe, expect, it } from 'vitest'
import { PageOfSite } from './page-of-site.ts'

const pages = [
  '/',
  '/orders/[order]',
  '/orders/new',
  '/news/',
  '/[town]/crossings',
  '/maps/[line].html',
]

describe('a page of a site', () => {
  it.each([
    ['/', '/'],
    ['/news', '/news/'],
    ['/news/', '/news/'],
    ['/orders/new', '/orders/new'],
    ['/orders/of-ada', '/orders/[order]'],
    ['/texel/crossings/', '/[town]/crossings'],
    ['/orders', null],
    ['/orders/of-ada/print', null],
    ['/newsletter', null],
    ['/texel/people', null],
    ['/maps/of-ada', null],
  ])('is found for %s as %s', (path, page) => {
    expect(PageOfSite.page(path, pages)).toBe(page)
  })
})
