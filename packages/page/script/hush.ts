/** What comes of a choice stands over the page while somebody is at its button, until Escape. */
export const hushByEscape = (): void => {
  const { dataset } = document.documentElement
  document.addEventListener('keydown', ({ key }) => {
    if (key === 'Escape') dataset['hushed'] = ''
  })
  const speakAgain = (): void => {
    delete dataset['hushed']
  }
  document.addEventListener('focusin', speakAgain)
  document.addEventListener('pointerover', speakAgain)
}
