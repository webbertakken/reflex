import { describe, expect, it } from 'vitest'
import { html } from './html.ts'

describe('html', () => {
  it('makes words of whatever is put into it, so that nobody can send a tag', () => {
    const theirs = `<img src=x onerror="alert('&')">`

    expect(html`<p title="${theirs}">${theirs}</p>`.html).toBe(
      '<p title="&lt;img src=x onerror=&quot;alert(&#39;&amp;&#39;)&quot;&gt;">&lt;img src=x onerror=&quot;alert(&#39;&amp;&#39;)&quot;&gt;</p>',
    )
  })

  it('leaves its own HTML as it is, also in a list', () => {
    expect(
      html`<ul>
        ${[1, 2].map((one) => html`<li>${one}</li>`)}
      </ul>`.html,
    ).toBe('<ul> <li>1</li><li>2</li> </ul>')
  })

  it('leaves out what is not there', () => {
    expect(html`a${null}${undefined}${false}${''}b${0}`.html).toBe('ab0')
  })

  it('writes a template of many lines on one', () => {
    expect(
      html`<p>
        one
        <b>two</b>
      </p>`.html,
    ).toBe('<p> one <b>two</b> </p>')
    expect(html`<q>${'two\n  lines'}</q>`.html).toBe('<q>two\n  lines</q>')
  })
})
