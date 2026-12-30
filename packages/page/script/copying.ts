import { all, make } from './dom.ts'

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

/** Gives all words that are to be taken along a button that copies them. */
export const offerToCopy = (within: ParentNode = document): void => {
  for (const words of all('.copy pre', within)) {
    const button = make('button', { className: 'choice', text: 'Copy' })
    button.type = 'button'
    button.addEventListener('click', () => void copy(words, button))
    words.after(button)
  }
}
