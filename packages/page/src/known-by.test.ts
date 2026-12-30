import { describe, expect, it } from 'vitest'
import { html } from './html.ts'
import { KnownBy } from './known-by.ts'

const picture = 'data:image/png;base64,iVBORw0KGgo='
const faces = new Map([
  ['mona/harbour', { name: 'The <harbour>', picture }],
  ['mona/tram', { name: 'City trams', picture: null }],
])

const filled = (...parts: Parameters<typeof html>) => KnownBy.fillIn(html(...parts).html, faces)

// docs/specs/010-places/face.md, "Where it stands"
describe('what a project is known by', () => {
  it('is its own name and picture', () => {
    expect(filled`${KnownBy.name('mona/harbour')}`).toBe(
      '<span class="its">mona/</span>The &lt;harbour&gt;',
    )
    expect(filled`${KnownBy.words('mona/harbour')}`).toBe('The &lt;harbour&gt;')
    expect(filled`${KnownBy.face('mona/harbour')}`).toBe(
      `<svg class="face" viewBox="0 0 96 96" aria-hidden="true"> <g id="face-mona-harbour"><image href="${picture}" width="96" height="96" /></g> </svg>`,
    )
    expect(filled`${KnownBy.smallFace('mona/harbour')}`).toContain('class="face small"')
  })

  it('has its picture in the page once, however often it is shown', () => {
    const page = filled`${KnownBy.face('mona/harbour')} ${KnownBy.smallFace('mona/harbour')} ${KnownBy.smallFace('mona/harbour')}`

    expect(page.split(picture)).toHaveLength(2)
    expect(page.split('<use href="#face-mona-harbour" />')).toHaveLength(3)
  })

  it('is its name and the letters of that, without a picture', () => {
    expect(filled`${KnownBy.face('mona/tram')}`).toMatch(
      /^<span class="face" aria-hidden="true"\s*>Ct<\/span\s*>$/,
    )
    expect(filled`${KnownBy.smallFace('mona/tram')}`).toMatch(/^<span class="face small"/)
  })

  it('is its address where its makers said nothing', () => {
    expect(filled`${KnownBy.name('mona/ferry')}`).toBe('<span class="its">mona/</span>ferry')
    expect(filled`${KnownBy.name('ferry')}`).toBe('ferry')
    expect(filled`${KnownBy.words('mona/ferry')}`).toBe('mona/ferry')
    expect(filled`${KnownBy.face('mona/night-watch')}`).toMatch(/>Nw<\/span\s*>$/)
  })

  it('is never what somebody else wrote', () => {
    const words = '<x-name of="mona/harbour" />'

    expect(filled`${words}`).toBe('&lt;x-name of=&quot;mona/harbour&quot; /&gt;')
  })
})
