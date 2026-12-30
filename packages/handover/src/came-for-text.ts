import type { CameFor, PageSeen } from './came-for.ts'
import { Count } from './count.ts'
import { section } from './text-parts.ts'

const seenIn = ({ name, within, at, visits, broken }: PageSeen): string =>
  `${name}${within === null ? '' : ` (${within})`}: ${Count.inDigits(visits)}, event ${at}${broken === null ? '' : `, broken by problem ${broken.number}: ${broken.says}`}`

/** What people came for as an agent reads it, on whichever page it stands. */
export const cameForIn = ({ within, parts, more, several }: CameFor): readonly string[] =>
  section(`What people came for, by their visits ${within}`, [
    ...parts.flatMap(({ pages, more: others, ...part }) => [
      `- ${seenIn(part)}`,
      ...pages.map((page) => `  - ${seenIn(page)}`),
      ...(others === null ? [] : [`  - ${others}`]),
    ]),
    ...(more === null ? [] : [`- ${more}`]),
    ...(several === null ? [] : [several]),
  ])
