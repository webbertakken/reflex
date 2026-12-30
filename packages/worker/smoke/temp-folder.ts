import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/** What the tests make, they make in one folder of the run's own, and it goes when the run ends. */
export default (): (() => void) => {
  const folder = mkdtempSync(join(tmpdir(), 'reflex-tests-'))
  process.env['TMPDIR'] = folder
  return () => rmSync(folder, { recursive: true, force: true })
}
