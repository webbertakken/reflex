import { Count, type Part, type Progress } from '@reflex/handover'
import { Sentence } from './sentence.ts'

const SAYS = [
  [['working', 'silent'], 'worked on'],
  [['waiting'], 'waiting for an agent'],
  [['watched'], 'watched'],
  [['held'], 'held'],
  [['closed'], 'over by itself'],
] as const satisfies readonly (readonly [readonly Progress['is'][], string])[]

/** How the work of agents stands, as in `One worked on, two watched.` */
export const agentsSay = ({ things }: Part): string => {
  const each = SAYS.flatMap(([those, says]) => {
    const count = things.filter(({ progress }) => those.some((one) => one === progress?.is)).length
    return count === 0 ? [] : [`${Count.inWords(count)} ${says}`]
  })
  const asked = things.filter(({ progress }) => progress === undefined).length
  return `${Sentence.capital([...each, ...(asked === 0 ? [] : [`${Count.inWords(asked)} asked after`])].join(', '))}.`
}
