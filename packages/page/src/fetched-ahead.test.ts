import { describe, expect, it } from 'vitest'
import { FetchedAhead } from './fetched-ahead.ts'

// docs/specs/004-interface-design/pages.md, "How fast"
describe('what a browser may fetch ahead', () => {
  it('can be read by it, which takes no expression in an address', () => {
    const rules: unknown = JSON.parse(FetchedAhead.rules)

    expect(rules).toMatchObject({
      prefetch: [{ eagerness: 'moderate' }, { eagerness: 'conservative' }],
    })
    expect(FetchedAhead.rules).not.toMatch(/"[^"]*[()\\][^"]*"/)
  })

  it('is the first page as well, but none of what is found there', () => {
    expect(FetchedAhead.rules).toContain('{"href_matches":{"pathname":"/","search":""}}')
  })

  it('stands to the letter in a page, and can be left out of it', () => {
    const page = `<head>${FetchedAhead.inPage.html}</head>`

    expect(page).toContain(`>${FetchedAhead.rules}</script>`)
    expect(FetchedAhead.without(page)).toBe('<head></head>')
  })
})
