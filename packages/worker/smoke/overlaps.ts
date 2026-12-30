import type { Page } from 'playwright-core'

/** Which texts of a page lie over each other, as in `"More about it" over "7 errors in 24 hours"`. */
export const overlaps = (page: Page): Promise<readonly string[]> =>
  page.evaluate(() => {
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    const nodes: Node[] = []
    while (walk.nextNode()) nodes.push(walk.currentNode)
    const seen = { opacityProperty: true, visibilityProperty: true }
    const texts = nodes.flatMap((node) => {
      const [its, says] = [node.parentElement, String(node.textContent).trim()]
      if (says === '' || its === null || !its.checkVisibility(seen) || its.closest('.vh, svg')) {
        return []
      }
      const range = document.createRange()
      range.selectNodeContents(node)
      return [...range.getClientRects()].map((box) => ({ node, box, says: says.slice(0, 40) }))
    })
    const both = texts.flatMap((one, nth) =>
      texts.slice(nth + 1).map((other) => [one, other] as const),
    )
    return both
      .filter(([one, other]) => {
        const [a, b] = [one.box, other.box]
        const wide = Math.min(a.right, b.right) - Math.max(a.left, b.left)
        const high = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
        // The lines of one text reach a little into each other.
        return one.node !== other.node && wide > 3 && high > 0.4 * Math.min(a.height, b.height)
      })
      .map(([one, other]) => `"${one.says}" over "${other.says}"`)
  })
