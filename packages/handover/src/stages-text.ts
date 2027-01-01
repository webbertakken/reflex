import { InHand } from './in-hand.ts'
import type { Stage, Stages } from './stages.ts'
import { section } from './text-parts.ts'
import { Wording } from './wording.ts'

const { text } = Wording

const stageIn = ({ name, is, at, says, found, leads }: Stage): string => {
  const when = at === null ? '' : `, ${at}`
  const told = says.length === 0 ? '' : `: ${text(says)}`
  const wrong = found === undefined ? '' : ` What was wrong: "${InHand.onOneLine(found)}"`
  const more = leads === undefined ? '' : ` ${leads.says}: ${leads.to}`
  return `- ${name}, ${is}${when}${told}${wrong}${more}`
}

/** The way of a repair as an agent reads it, or nothing where there is none. */
export const wayIn = (stages: Stages | null): readonly string[] =>
  stages === null ? [] : section(stages.name, stages.all.map(stageIn))
