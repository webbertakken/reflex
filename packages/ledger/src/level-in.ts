import { Level } from '@reflex/lines'
import { Column, type Row } from './sql.ts'

/** How grave a row says that its lines are. */
export const levelIn = (row: Row): Level => {
  const level = Level.all[Column.number(row, 'level')]
  if (level === undefined) throw new TypeError('level is no level')
  return level
}
