import { all, first, make } from './dom.ts'
import { askAgain, onScreen, replace } from './fresh.ts'

const SECOND = 1000
const LINES_AFTER = 2 * SECOND
const COUNTS_AFTER = 10 * SECOND
const SAID_AFTER = 10 * SECOND

/** The most rows that stay, for a page that is open all day would grow without an end. */
const MOST_ROWS = 2000

const AT = '#live'

const stream = (): HTMLElement | null => first('.stream')

/** Its newest line stands at the bottom, where a scroll of nothing is. */
const isAtEnd = (): boolean => Math.abs(stream()?.scrollTop ?? 0) < 8

const numberOf = (row: HTMLElement | undefined): string | null =>
  /\/logs\/(\d+)/.exec(first('a.text', row)?.getAttribute('href') ?? '')?.[1] ?? null

const newest = (): string | null => numberOf(all('.stream .row-of-line').at(-1))

/** The same page, asked in another way. */
const addressWith = (name: string, value: string): string => {
  const query = new URLSearchParams(location.search)
  for (const other of ['olderThan', 'newerThan']) query.delete(other)
  query.set(name, value)
  return `${location.pathname}?${query}`
}

/** Shows what comes as it comes: docs/specs/004-interface-design/pages.md, "Live". */
export const goLive = (): { readonly toggle: () => void; readonly toEnd: () => void } => {
  const button = make('button', { className: 'live', text: 'Live' })
  button.type = 'button'
  const pill = make('button', { className: 'came-new' })
  pill.type = 'button'
  const said = make('p', { className: 'vh', role: 'status' })
  const [ofLines, tools] = [stream() !== null, first('.tools')]
  let [isLive, waiting, unsaid, saidAt] = [false, 0, 0, 0]
  let [isAsking, isCounting] = [false, false]
  const isOnScreen = onScreen(() => void askAll())

  const show = (doesAnswer = true): void => {
    button.ariaPressed = `${isLive}`
    button.textContent = isLive && !doesAnswer ? 'Live, no answer' : 'Live'
    pill.textContent = `${waiting} new`
    pill.hidden = waiting === 0
  }
  const tell = (): void => {
    if (unsaid === 0 || Date.now() - saidAt < SAID_AFTER) return
    said.textContent = `${unsaid} new ${unsaid === 1 ? 'line' : 'lines'}`
    ;[unsaid, saidAt] = [0, Date.now()]
  }

  /** Puts rows at the end, and leaves where it is what somebody reads. */
  const append = (rows: readonly HTMLElement[]): void => {
    const [box, list] = [stream(), first('.stream ol')]
    if (box === null || list === null || rows.length === 0) return

    const wasAtEnd = isAtEnd()
    const before = box.scrollHeight
    list.append(...rows)
    if (wasAtEnd) {
      for (const row of all('.stream li').slice(0, -MOST_ROWS)) row.remove()
      box.scrollTop = 0
    } else {
      waiting += rows.length
      // Safari keeps the distance to the end, and not what is on the screen.
      if (!CSS.supports('overflow-anchor', 'auto')) box.scrollTop -= box.scrollHeight - before
    }
    unsaid += rows.length
  }

  const showWhole = (page: Document): void => {
    replace('.list', page)
    waiting = 0
    stream()?.append(pill)
  }

  const askLines = async (): Promise<void> => {
    if (isAsking || !isLive || !isOnScreen()) return
    isAsking = true
    const last = newest()
    const page = await askAgain(last === null ? undefined : addressWith('newerThan', last))
    isAsking = false
    if (!isLive) return
    if (page !== null) {
      const rows = all('.stream li', page)
      const hasMore = first('.edge a[href*="newerThan"]', page) !== null
      if (last === null) showWhole(page)
      else if (hasMore) {
        const latest = await askAgain()
        if (latest !== null) showWhole(latest)
        const note = make('li', {
          className: 'not-kept',
          text: 'More came at once than fits here.',
        })
        first('.stream ol')?.prepend(note)
      } else append(rows)
    }
    show(page !== null)
    tell()
  }

  const askCounts = async (): Promise<void> => {
    if (isCounting || !isLive || !isOnScreen()) return
    isCounting = true
    const page = await askAgain(ofLines ? addressWith('most', '1') : undefined)
    isCounting = false
    if (!isLive || page === null) {
      show(page !== null)
      return
    }
    // Whoever is at a row would lose their place, so a list stays as it is until they leave it.
    const isInList = first('.list')?.contains(document.activeElement) === true
    for (const part of ['.how-now', '.when', '.both > aside', '.tab']) {
      if (first(part)?.contains(document.activeElement) !== true) replace(part, page)
    }
    if (!ofLines && !isInList) replace('.list', page)
    show()
  }

  const askAll = async (): Promise<void> => {
    await Promise.all([ofLines && askLines(), askCounts()])
  }

  const turn = (on: boolean): void => {
    isLive = on
    const { pathname, search } = location
    history.replaceState(history.state, '', `${pathname}${search}${on ? AT : ''}`)
    show()
    if (!on) return
    // A time that ends, or a page of older lines, has no newest line to wait for.
    const day = first('.times a[href*="24h"]')
    const isNow = first('.times [aria-current]') !== null
    const isLatest = !/[?&](?:older|newer)Than=/.test(search)
    if (!isNow && day !== null) location.assign(`${day.getAttribute('href')}${AT}`)
    else if (!isLatest)
      location.assign(
        `${addressWith('within', new URLSearchParams(search).get('within') ?? '24h')}${AT}`,
      )
    else void askAll()
  }

  const toEnd = (): void => {
    waiting = 0
    show()
    const box = stream()
    if (box !== null) box.scrollTop = 0
  }

  if (first('.list') !== null) {
    tools?.append(button)
    first('.lines')?.append(said)
    stream()?.append(pill)
    button.addEventListener('click', () => turn(!isLive))
    pill.addEventListener('click', toEnd)
    stream()?.addEventListener('scroll', () => {
      if (isAtEnd() && waiting > 0) toEnd()
    })
    if (location.hash === AT) turn(true)
    show()
    setInterval(() => void (ofLines && askLines()), LINES_AFTER)
    setInterval(() => void askCounts(), COUNTS_AFTER)
  }
  return { toggle: () => button.click(), toEnd }
}
