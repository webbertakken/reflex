import { html, type Html } from './html.ts'

const [MOST, WIDE] = [5, 24]
const STAR = 'M12 3.2l2.7 5.6 6.1.8-4.5 4.3 1.1 6.1-5.4-3-5.4 3 1.1-6.1L3.200 9.600l6.100-.8z'

/** What a reporter gave an answer, for the eye and aloud. */
export const starsOf = (given: number): Html =>
  html`<span class="stars"
    ><span class="vh">${given} of ${MOST} stars</span
    ><svg viewBox="0 0 ${MOST * WIDE} ${WIDE}" aria-hidden="true">
      ${Array.from(
        { length: MOST },
        (_, nth) =>
          html`<path
            ${nth < given && html`class="given"`}
            transform="translate(${nth * WIDE})"
            d="${STAR}"
          />`,
      )}
    </svg></span
  >`
