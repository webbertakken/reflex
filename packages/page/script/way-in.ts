// A frame of other software cannot sign in, for GitHub shows itself in none, and a browser keeps the
// cookies of a frame apart. So a window signs in, and hands the frame a pass that works once:
// docs/specs/013-signing-in/signing-in.md, "In a frame".

import { offerToCopy } from './copying.ts'
import { under } from './dom.ts'

/** What this Reflex gave the window, which nobody but a page of this Reflex may hear. */
const { pass } = document.querySelector('main')?.dataset ?? {}

const isWindow = (opener: unknown): opener is Window => opener !== null

const say = (words: string): void => {
  const below = document.querySelector('.below')
  below?.setAttribute('role', 'status')
  if (below !== null) below.textContent = words
}

/** Whether the frame is let in now, and why not. */
const letIn = async (given: string): Promise<string | null> => {
  const body = new URLSearchParams({ pass: given })
  const answer = await fetch(`${under}/_/let-in`, { method: 'POST', body })
  if (!answer.ok) return 'That did not let this frame in. Try it again.'

  const page = await fetch(location.href, { headers: { accept: 'text/html' } })
  if (page.status !== 401) return null
  return 'This browser keeps no sign-in for a frame. Open Reflex in a window of its own.'
}

const showPage = async (given: string): Promise<void> => {
  try {
    const why = await letIn(given)
    if (why === null) location.reload()
    else say(why)
  } catch {
    say('Reflex does not answer. Try it again.')
  }
}

offerToCopy()
if (pass === undefined) {
  window.addEventListener('message', ({ origin, data }: MessageEvent<unknown>) => {
    if (origin === location.origin && typeof data === 'string') void showPage(data)
  })
} else if (isWindow(window.opener)) {
  window.opener.postMessage(pass, location.origin)
  window.close()
}
