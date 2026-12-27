import { all, make } from './dom.ts'
import { findHere } from './find.ts'
import { listenToKeys } from './keys.ts'
import { tellZone } from './zone.ts'

const copy = async (words: HTMLElement, button: HTMLElement): Promise<void> => {
  try {
    await navigator.clipboard.writeText(words.textContent)
    button.textContent = 'Copied'
  } catch {
    // The browser may not let a page do this. Then the words are selected, for the keys of whoever reads.
    getSelection()?.selectAllChildren(words)
    button.textContent = 'Press Ctrl and C'
  }
}

for (const words of all('.copy pre')) {
  const button = make('button', { className: 'choice', text: 'Copy' })
  button.type = 'button'
  button.addEventListener('click', () => void copy(words, button))
  words.after(button)
}
listenToKeys(findHere().open)
// A page that shows a secret is never asked for again, for it would come back without it.
if (all('.once').length === 0) void tellZone()
