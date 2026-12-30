import { all, first, make, under } from './dom.ts'
import { askAgain } from './fresh.ts'

/** So long nobody types before it is asked for, for each question goes to every project. */
const PAUSE = 80

/** The arrows walk through what was found, and from the first of it back to the field. */
const walk = (links: readonly HTMLElement[], field: HTMLElement, by: 1 | -1): void => {
  const at = links.findIndex((link) => link === document.activeElement)
  const next = links[at + by] ?? (at + by < 0 ? field : links.at(-1))
  next?.focus()
}

/**
 * Finds in place, over whatever page is open: docs/specs/004-interface-design/parts.md, "Find".
 * Without a script the same is a page of its own.
 */
export const findHere = (): { readonly open: () => void } => {
  const sheet = make('dialog', { className: 'finder' })
  sheet.ariaLabel = 'Find'
  sheet.setAttribute('closedby', 'any')

  const form = make('form', { className: 'find', role: 'search' })
  const field = make('input')
  field.type = 'search'
  field.maxLength = 200
  field.autocomplete = 'off'
  field.spellcheck = false
  field.placeholder = 'harbour, timetable, disk full'
  field.ariaLabel = 'Find a project, a page or a problem'
  const close = make('button', { className: 'choice', text: 'Close' })
  close.type = 'button'
  form.append(field, close)

  const [says, found] = [
    make('p', { className: 'quiet', role: 'status' }),
    make('div', { className: 'found' }),
  ]
  sheet.append(form, says, found)
  document.body.append(sheet)

  const look = new CSSStyleSheet()

  const links = (): HTMLElement[] => all('h3 a, .into a', found)

  /** Whether what is shown is what the field asks for: an older answer can come after a newer one. */
  const find = async (): Promise<boolean> => {
    const words = field.value
    const page = await askAgain(`${under}/?${new URLSearchParams({ find: words })}`)
    if (words !== field.value) return false

    const now = page && first('.found', page)
    says.textContent = now
      ? (first('h1', page)?.textContent ?? '')
      : 'Reflex does not answer. Try it again.'
    // What was found has a look of its own, which this page has no other use for.
    const its = page && all('style', page).at(-1)
    if (its && document.adoptedStyleSheets.length === 0) {
      look.replaceSync(its.textContent)
      document.adoptedStyleSheets.push(look)
    }
    found.replaceChildren(...(now?.childNodes ?? []))
    return now !== null
  }

  let pause = 0
  field.addEventListener('input', () => {
    clearTimeout(pause)
    pause = window.setTimeout(() => void find(), PAUSE)
  })
  form.addEventListener('submit', (event) => {
    event.preventDefault()
    void find().then((isShown) => isShown && links()[0]?.click())
  })
  close.addEventListener('click', () => sheet.close())
  sheet.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    walk(links(), field, event.key === 'ArrowDown' ? 1 : -1)
  })

  const open = (): void => {
    const onPage = first('main .find input')
    if (onPage !== null) {
      onPage.focus()
      return
    }
    if (sheet.open) return
    sheet.showModal()
    field.focus()
    field.select()
    void find()
  }

  document.addEventListener('click', (event) => {
    if (!(event.target instanceof Element) || !event.target.closest('#to-find')) return
    if (event.ctrlKey || event.metaKey || event.shiftKey) return
    event.preventDefault()
    open()
  })
  return { open }
}
