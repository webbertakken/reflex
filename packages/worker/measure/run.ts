/**
 * Measures what a message costs, and how long it takes: `yarn workspace @reflex/worker measure`.
 * docs/research/cost.md has what came of it.
 */
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Ledger } from '@reflex/ledger'
import { build } from 'rolldown'
import config from '../rolldown.config.ts'
import { Reflex } from '../smoke/reflex.ts'
import { sqliteFile } from './sqlite-file.ts'
import { aMonth, errorIn, later, lots, run, visit, vocabulary } from './story.ts'

const HOUR = 3_600_000

/** On a clock of ten past ten, in the middle of a month. */
const now = Date.parse('2026-12-16T10:10:00Z')

const NEW = ['Day.New', 'Week.New', 'Month.New']

/** Each kind of message, after the ones that have to come before it in the same hour. */
const KINDS: Record<string, readonly [before: object[], message: object]> = {
  'a visit, by somebody who was here yesterday': [[visit('4.0.0', now, 1)], visit('4.0.0', now, 1)],
  'a visit, by somebody new': [[visit('4.0.0', now, 1, NEW)], visit('4.0.0', now, 1, NEW)],
  'what a visit tells later, with two events': [[later('4.0.0', 1)], later('4.0.0', 1)],
  'a run of a tool, in a repository that ran before': [[run('1.0.4', 7)], run('1.0.4', 7)],
  'the first run of a repository in a month, in three folders': [
    [run('1.0.4', 7, [1])],
    run('1.0.4', 8, [2, 3, 4]),
  ],
  'a thousand requests that a server answered': [
    [{ place: 'server', version: '4.0.0', by: 'person', runs: 1000 }],
    { place: 'server', version: '4.0.0', by: 'person', runs: 1000 },
  ],
  'a visit with an error that is known': [
    [{ ...visit('4.0.0', now, 1), errors: [errorIn(1)] }],
    { ...visit('4.0.0', now, 1), errors: [errorIn(1)] },
  ],
  'a visit with an error that nobody saw before': [
    [visit('4.0.0', now, 1)],
    { ...visit('4.0.0', now, 1), errors: [errorIn(2)] },
  ],
  'the first message of an hour': [
    [visit('4.0.0', now - HOUR, 1), run('4.0.0', 7)],
    visit('4.0.0', now, 1),
  ],
}

const meterFolder = async (): Promise<string> => {
  const folder = await Reflex.newFolder()
  await build({
    ...config,
    cwd: import.meta.dirname,
    input: 'meter.ts',
    output: { ...config.output, file: join(folder, 'meter.js') },
  })
  const meter = {
    name: 'meter',
    main: 'meter.js',
    no_bundle: true,
    compatibility_date: '2026-12-01',
    durable_objects: { bindings: [{ name: 'METER', class_name: 'Meter' }] },
    exports: { Meter: { type: 'durable-object', storage: 'sqlite' } },
  }
  await writeFile(join(folder, 'wrangler.json'), JSON.stringify(meter))
  return folder
}

/** The rows that each kind of message writes and reads, as `workerd` counts them. */
const rowsOfEach = async (): Promise<string[]> => {
  const folder = await meterFolder()
  const rows: string[] = []
  for (const [kind, [before, message]] of Object.entries(KINDS)) {
    const told = [...before, message].map((one) => {
      const isEarlier = kind.includes('hour') && one !== message
      return `${isEarlier ? now - HOUR : now} ${JSON.stringify(one)}`
    })
    const meter = await Reflex.start(await Reflex.newFolder(), folder)
    const [, answer] = await meter.ask('POST', '/', {
      body: [JSON.stringify(vocabulary), ...told].join('\n'),
    })
    await meter.stop()

    const [written, read] = String(answer.split('\n').at(-1)).split(' ').map(Number)
    rows.push(`| ${kind} | ${written} | ${read} | \$${written?.toFixed(2)} |`)
  }
  return rows
}

const at = (sorted: readonly number[], share: number): string =>
  `${(sorted[Math.floor(sorted.length * share)] ?? Number.NaN).toFixed(1)} ms`

/** The seconds of the processor that a process spent until now. */
const cpuOf = async (pid: number): Promise<number> => {
  const stat = await readFile(`/proc/${pid}/stat`, 'utf8')
  const fields = stat.slice(stat.lastIndexOf(')') + 2).split(' ')
  return (Number(fields[11]) + Number(fields[12])) / 100
}

const speed = async (messages: number, asked: number): Promise<string[]> => {
  await Reflex.build()
  const data = await Reflex.newFolder()
  const first = await Reflex.start(data)
  await first.ask('PUT', '/harbour', { body: vocabulary })
  await first.stop()

  // A month of messages goes straight into its database, for a clock cannot be hurried.
  const folder = join(data, 'reflex-Project')
  const file = (await readdir(folder)).find((name) => /^[\da-f]+\.sqlite$/.test(name))
  const kept = Ledger.open(sqliteFile(join(folder, String(file))), { atHome: true }).kept()
  const began = performance.now()
  for (const { text, now: moment } of aMonth(Date.now(), messages)) kept?.take(text, moment)
  const each = (performance.now() - began) / messages

  const reflex = await Reflex.start(data)
  const time = async (count: number, ask: (nth: number) => Promise<unknown>): Promise<string> => {
    const [spent, before]: [number[], number] = [[], await cpuOf(reflex.pid)]
    for (let nth = 0; nth < count; nth++) {
      const start = performance.now()
      await ask(nth)
      spent.push(performance.now() - start)
    }
    const sorted = spent.toSorted((one, other) => one - other)
    const cpu = ((await cpuOf(reflex.pid)) - before) / count
    return `${at(sorted, 0.5)} | ${at(sorted, 0.95)} | ${at(sorted, 0.99)} | ${(1000 * cpu).toFixed(2)} ms`
  }
  const draw = lots(7)
  const tell = (nth: number) => {
    const errors = draw() < 0.02 ? [errorIn(Math.floor(draw() * 60))] : []
    const told = nth % 3 === 0 ? visit('4.150.0', Date.now(), nth) : later('4.150.0', nth)
    return reflex.ask('POST', '/harbour', { body: { ...told, errors } })
  }

  await time(300, tell)
  const lines = [
    `| nothing: an address that is not there | ${await time(asked, () => reflex.ask('GET', '/a/b/c'))} |`,
    `| a message | ${await time(asked, tell)} |`,
    `| the first page | ${await time(Math.ceil(asked / 10), () => reflex.ask('GET', '/'))} |`,
  ]
  await reflex.stop()
  return [...lines, '', `In the ledger alone, in Node: ${(1000 * each).toFixed(0)} µs a message.`]
}

const [messages = '200000', asked = '3000'] = process.argv.slice(2)

process.stdout.write(
  [
    '| A message | Rows written | Rows read | A million of them, written |',
    '| --- | --- | --- | --- |',
    ...(await rowsOfEach()),
    '',
    `| Asked of a Reflex at home, after a month of ${messages} messages | Half | 95 % | 99 % | Processor |`,
    '| --- | --- | --- | --- | --- |',
    ...(await speed(Number(messages), Number(asked))),
    '',
  ].join('\n'),
)
