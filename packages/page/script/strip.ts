import { all } from './dom.ts'

const columns = (): HTMLElement[] => all('.strip a')

const partOf = (column: Element | undefined, name: string): string | null =>
  new URLSearchParams(column?.getAttribute('href') ?? '').get(name)

const columnAt = ({ target }: Event): number =>
  columns().findIndex((column) => target instanceof Node && column.contains(target))

/** Draws a time out of the strip, from where somebody presses to where they let go. */
export const drawTime = (): void => {
  let from = -1
  let to = -1
  const mark = (): void => {
    const [low, high] = [Math.min(from, to), Math.max(from, to)]
    for (const [nth, column] of columns().entries()) {
      column.classList.toggle('chosen', from !== to && nth >= low && nth <= high)
    }
  }

  document.addEventListener('dragstart', (event) => {
    if (columnAt(event) !== -1) event.preventDefault()
  })
  document.addEventListener('pointerdown', (event) => {
    if (event.button === 0) from = to = columnAt(event)
  })
  document.addEventListener('pointermove', (event) => {
    const at = columnAt(event)
    if (from === -1 || at === -1 || at === to) return
    to = at
    mark()
  })
  document.addEventListener('pointerup', () => {
    const [low, high] = [Math.min(from, to), Math.max(from, to)]
    from = to = -1
    if (low === -1 || low === high) return

    const [since, until] = [partOf(columns()[low], 'since'), partOf(columns()[high], 'until')]
    const query = new URLSearchParams(columns()[low]?.getAttribute('href') ?? '')
    if (since === null || until === null) return
    query.set('until', until)
    location.assign(`?${query}`)
  })
}
