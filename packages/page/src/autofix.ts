import type { AutofixTold } from '@reflex/handover'
import { html, type Html } from './html.ts'
import { Sentence } from './sentence.ts'

/** The switch of a project: docs/specs/004-interface-design/parts.md, "Autofix". */
export const autofixOf = (project: string, { isOn, says }: AutofixTold): Html =>
  html`<section class="autofix setting" id="autofix" aria-labelledby="autofix-name">
    <h2 id="autofix-name">Autofix</h2>
    <p id="autofix-says">${Sentence.plain(says)}</p>
    <form class="choices" method="post" action="/${project}/autofix">
      <input type="hidden" name="does" value="${isOn ? 'off' : 'on'}" />
      <button
        class="choice switch"
        role="switch"
        aria-checked="${isOn ? 'true' : 'false'}"
        aria-labelledby="autofix-name"
        aria-describedby="autofix-says"
      >
        <span class="track" aria-hidden="true"></span>${isOn ? 'On' : 'Off'}
      </button>
    </form>
  </section>`
