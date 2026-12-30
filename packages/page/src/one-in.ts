import { html, type Html } from './html.ts'

/** More of them than this are a texture, and nobody sees the one. */
const MOST = 100

const PITCH = 9

/** One in so many, as that many dots of which one is filled: parts.md, "How many meet it". */
export const oneIn = (each: number): Html | null => {
  if (each < 3 || each > MOST) return null

  const wide = each <= 10 ? each : each <= 40 ? 10 : 20
  const at = (nth: number): string =>
    `M${(nth % wide) * PITCH + 4} ${Math.floor(nth / wide) * PITCH + 4}h0`
  const others = Array.from({ length: each - 1 }, (_, nth) => at(nth + 1)).join('')
  const [width, height] = [wide * PITCH, Math.ceil(each / wide) * PITCH]
  return html`<svg
    class="one-in"
    width="${width}"
    height="${height}"
    viewBox="0 0 ${width} ${height}"
    aria-hidden="true"
  >
    <path d="${others}" />
    <path class="it" d="${at(0)}" />
  </svg>`
}
