// A frame of other software cannot sign in, for GitHub shows itself in none, and a browser keeps the
// cookies of a frame apart. So a window signs in, and hands the frame a pass that works once:
// docs/specs/013-signing-in/signing-in.md, "In a frame".

/** What this Reflex gave the window, which nobody but a page of this Reflex may hear. */
const { pass } = document.querySelector('main')?.dataset ?? {}

const isWindow = (opener: unknown): opener is Window => opener !== null

const letIn = async (given: string): Promise<void> => {
  const answer = await fetch('/_/let-in', {
    method: 'POST',
    body: new URLSearchParams({ pass: given }),
  })
  if (answer.ok) location.reload()
}

if (pass === undefined) {
  window.addEventListener('message', ({ origin, data }: MessageEvent<unknown>) => {
    if (origin === location.origin && typeof data === 'string') void letIn(data)
  })
} else if (isWindow(window.opener)) {
  window.opener.postMessage(pass, location.origin)
  window.close()
}
