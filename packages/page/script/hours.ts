import { all, make } from './dom.ts'

const HOURS = 36
const BEHIND = 24

const read = (svg: SVGElement, name: string): number[] =>
  (svg.dataset[name] ?? '').split(' ').map(Number)

const timeOf = (hour: number, minutes: string): string =>
  `${String(((hour % 24) + 24) % 24).padStart(2, '0')}:${minutes}`

const DIGITS = new Intl.NumberFormat('en-GB')

const errors = (count: number): string =>
  `${DIGITS.format(count)} ${count === 1 ? 'error' : 'errors'}`

/** What an hour of a chart brought, or is to bring. */
const wordsOf = (svg: SVGElement, hour: number): string => {
  const [start = '0', minutes = '00'] = (svg.dataset['from'] ?? '').split(':')
  const from = Number(start) + hour
  const when = `${timeOf(from, minutes)} to ${timeOf(from + 1, minutes)}`
  const count = read(svg, 'hours')[hour] ?? 0
  if (hour < BEHIND) return `${when}, ${errors(count)}`
  return count === 0 ? `${when}, hardly any to come` : `${when}, about ${errors(count)} to come`
}

/** Tells what one hour of a large chart holds, where somebody points or walks with the arrows. */
const listen = (chart: HTMLElement): void => {
  const svg = chart.querySelector('svg')
  if (svg === null) return

  const words = make('p', { className: 'hour', role: 'status' })
  const pointer = make('i', { className: 'at' })
  chart.append(words, pointer)
  chart.tabIndex = 0
  chart.role = 'group'
  chart.ariaLabel = 'Errors by the hour. The arrows walk through them.'

  let hour = BEHIND - 1
  const show = (at: number): void => {
    hour = Math.min(Math.max(at, 0), HOURS - 1)
    chart.dataset['hour'] = String(hour)
    words.textContent = wordsOf(svg, hour)
    pointer.style.left = `${(100 * hour) / HOURS}%`
  }
  const hide = (): void => {
    delete chart.dataset['hour']
    words.textContent = ''
  }
  const point = (event: PointerEvent): void => {
    const { left, width } = svg.getBoundingClientRect()
    show(Math.floor(((event.clientX - left) / width) * HOURS))
  }

  chart.addEventListener('pointermove', point)
  chart.addEventListener('pointerdown', point)
  chart.addEventListener('pointerleave', (event) => event.pointerType === 'mouse' && hide())
  chart.addEventListener('blur', hide)
  chart.addEventListener('keydown', (event) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (by === undefined) return
    event.preventDefault()
    show('hour' in chart.dataset ? hour + by : hour)
  })
}

export const tellHours = (): void => {
  for (const chart of all('.chart:not([tabindex])')) listen(chart)
}
