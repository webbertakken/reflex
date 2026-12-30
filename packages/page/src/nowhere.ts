import { Wording, type NowherePage, type WayOn, type WordOfAddress } from '@reflex/handover'
import { fieldOf } from './found.ts'
import { html, type Html } from './html.ts'
import { KnownBy } from './known-by.ts'
import { Sentence } from './sentence.ts'

const SHAPES = { there: 'shape better', wrong: 'shape worse' } as const

/** A word of the address, which leads somewhere for as long as the address is right. */
const wordOf = ({ word, is, at, says }: WordOfAddress): Html =>
  html`<li>
    <div>
      ${is === 'there' ? html`<a href="${at}">${word}</a>` : html`<b class="${is}">${word}</b>`}
      <small class="${is}"
        >${is !== 'unread' && html`<i class="${SHAPES[is]}" aria-hidden="true"></i>`}${says}</small
      >
    </div>
  </li>`

const LEADS_ON = html`<span class="face plain-face" aria-hidden="true"
  ><svg class="glass" viewBox="0 0 16 16"><path d="M3 8h10M9 4l4 4-4 4" /></svg
></span>`

const wayOf = ({ at, project, page }: WayOn): Html =>
  html`<li>
    ${page === null ? KnownBy.face(project) : LEADS_ON}
    <div>
      <h3><a href="${at}">${page ?? Sentence.name(project)}</a></h3>
      <p>${at}</p>
    </div>
  </li>`

type Setting = { readonly signedInAs?: string | undefined }

const asking = (asks: string, path: string, { signedInAs }: Setting): Html =>
  html`<section>
    <h2>Did somebody send you here?</h2>
    <p>Send them this back. They let you in on the page of their account.</p>
    <div class="copy"><pre tabindex="0" aria-label="What to send them">${asks}</pre></div>
    <p>
      You are signed in as ${signedInAs}.
      <a
        class="later"
        href="/_/sign-in?${new URLSearchParams({ to: path, other: 'yes' }).toString()}"
        >Sign in as somebody else</a
      >
    </p>
  </section>`

/** The page of docs/specs/004-interface-design/pages.md, "Where nothing is". */
export const nowhereOf = (page: NowherePage, setting: Setting): Html => {
  const { says, below, words, near, find, restore, asks } = page
  return html`<h1>${Sentence.of(says)}</h1>
    <p class="below">${Wording.text(below)}</p>
    ${
      restore !== null &&
      html`<div class="choices"><a class="choice" href="${restore}">Restore it</a></div>`
    }
    ${
      words.length > 0 &&
      html`<ol class="trail" aria-label="The address">
        ${words.map(wordOf)}
      </ol>`
    }
    <div class="side">
      <section class="ways">
        ${
          near.ways.length > 0 &&
          html`<h2>${near.name}${near.name === 'Did you mean' && '?'}</h2>
            <ul>
              ${near.ways.map(wayOf)}
            </ul>`
        }
      </section>
      <div class="instead">
        <section>
          <h2>Find it by a word</h2>
          ${fieldOf(find, {})}
        </section>
        ${asks !== null && asking(asks, words.at(-1)?.at ?? '/', setting)}
      </div>
    </div>`
}
