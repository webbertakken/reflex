import { spawn, spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import process from 'node:process'
import { HandOver } from '../src/program/hand-over.ts'

/**
 * Hands a message to a process of its own, which outlives this one. It works while this process
 * ends, when nothing can be waited for any more, and it never throws.
 */
export const handOver = (to: string, key: string | null, message: string): void => {
  const { execPath, pid, ppid, versions } = process
  const how = HandOver.of({ execPath, pid, ppid, isBun: versions['bun'] !== undefined })
  if (how === null) return

  const told = { REFLEX_TO: to, REFLEX_MESSAGE: message, ...(key !== null && { REFLEX_KEY: key }) }
  const options = {
    // Bun reads settings from the folder that it starts in, and Windows keeps that folder in use.
    cwd: tmpdir(),
    env: { ...process.env, ...how.env, ...told },
    stdio: 'ignore',
    windowsHide: true,
  } as const
  try {
    if (how.waits !== null) spawnSync(execPath, how.args, { ...options, timeout: how.waits })
    else {
      const sender = spawn(execPath, how.args, { ...options, detached: true })
      sender.on('error', () => {})
      sender.unref()
    }
  } catch {
    // The system starts no other process. Then this message is lost, and the program ends as it would.
  }
}
