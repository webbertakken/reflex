import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { HELP } from './command.ts'
import { map, sections, using, type Answered } from './try-run.ts'

const at = 'http://localhost:8787'
const me = { REFLEX_AGENT: 'mender-1' }

// docs/specs/007-problems/spots.md, "What the makers hand over"
describe('the source maps of a version', () => {
  const done: Answered = [204, '']

  it('are named first, and those that Reflex does not have go there without the code', async () => {
    const wanted = JSON.stringify(['main.js', 'assets/ticket.js'])
    const tool = using([[200, wanted], done, done], { REFLEX_KEY: 'secret' })

    expect(await tool.reflex('maps', 'harbour', '1.0.4', 'dist')).toBe(0)
    expect(tool.asked.map(({ method, url }) => `${method} ${url}`)).toEqual([
      `PUT ${at}/harbour/maps/1.0.4`,
      `PUT ${at}/harbour/maps/1.0.4/main.js`,
      `PUT ${at}/harbour/maps/1.0.4/assets/ticket.js`,
    ])
    const digest = createHash('sha256').update(JSON.stringify(map)).digest('hex')
    expect(await tool.asked[0]?.json()).toEqual({ 'main.js': digest, 'assets/ticket.js': digest })
    expect(tool.asked[1]?.headers.get('authorization')).toBe('Bearer secret')
    expect(await tool.asked[1]?.json()).toEqual(map)
    expect(tool.said).toEqual(['Reflex has 2 source maps more.'])
  })

  it('stay here when another version had them already', async () => {
    const tool = using([[200, '["main.js"]'], done])
    await tool.reflex('maps', 'harbour', '1.0.4', 'dist')

    expect(tool.asked).toHaveLength(2)
    expect(tool.said).toEqual(['Reflex has one source map more. It had the other 1 already.'])
  })

  it('wait for the next minute when they were too many for this one', async () => {
    const tool = using([[200, '["main.js"]'], [429, 'Ask again.', 48], done])

    expect(await tool.reflex('maps', 'harbour', '1.0.4', 'one')).toBe(0)
    expect(tool.waited).toEqual([48_000])
    expect(await tool.asked[2]?.json()).toEqual(map)
  })

  it.each(['{}', '<!doctype html>'])('stay here when %s is all that is answered', async (words) => {
    const tool = using([[200, words]])

    expect(await tool.reflex('maps', 'harbour', '1.0.4', 'dist')).toBe(1)
    expect(tool.complained).toEqual([`${at} did not say which source maps it lacks.`])
  })

  it('go without the code from a map in sections as well', async () => {
    const tool = using([[200, '["main.js"]'], done])
    await tool.reflex('maps', 'harbour', '1.0.4', 'sections')

    expect(await tool.asked[1]?.json()).toEqual({ version: 3, sections })
  })

  it.each([
    [[[400, 'version has to be 3']], 1],
    [
      [
        [200, '["main.js"]'],
        [400, 'version has to be 3'],
      ],
      2,
    ],
    [[[429, 'version has to be 3', 86_400]], 1],
  ] satisfies [Answered[], number][])(
    'stop at the first answer of %j that is a refusal, and it says why',
    async (answers, asked) => {
      const tool = using(answers)

      expect(await tool.reflex('maps', 'harbour', '1.0.4', 'dist')).toBe(1)
      expect([tool.asked.length, tool.complained]).toEqual([asked, ['version has to be 3']])
    },
  )

  it.each([[[null]], [[[200, '["main.js"]'], null]]] satisfies [Answered[]][])(
    'stop when Reflex is away, as after %j',
    async (answers) => {
      const tool = using(answers)

      expect(await tool.reflex('maps', 'harbour', '1.0.4', 'dist')).toBe(1)
      expect(tool.complained[0]).toContain('No Reflex answers')
    },
  )

  it.each([
    ['empty', 'There is no source map in empty: nothing that ends in .js.map.'],
    ['gone', 'gone cannot be read: Error: no such folder'],
    ['wrong', 'main.js.map in wrong is no source map.'],
  ])('are missed when a folder is %s', async (folder, why) => {
    const tool = using()

    expect(await tool.reflex('maps', 'harbour', '1.0.4', folder)).toBe(1)
    expect([tool.asked, tool.complained]).toEqual([[], [why]])
  })

  it.each([[[]], [['harbour']], [['harbour', '1.0.4']], [['harbour', '1.0.4', 'a', 'b']]])(
    'are of a project, a version and a folder, and not of %j',
    async (words) => {
      const tool = using()

      expect(await tool.reflex('maps', ...words)).toBe(2)
      expect(tool.complained).toEqual(['Say of what: reflex maps harbour 1.0.4 dist.'])
    },
  )

  it('are not for another Reflex', async () => {
    const tool = using()

    expect(await tool.reflex('maps', 'https://reflex.example/harbour', '1.0.4', 'dist')).toBe(2)
  })
})

// docs/specs/012-command-line/commands.md
describe('what an agent reads', () => {
  it.each([
    [['list'], '/queue'],
    [['list', 'harbour'], '/harbour/queue'],
    [['show'], '/'],
    [['show', 'harbour/51'], '/harbour/51'],
    [['show', '/harbour/2026-11/used'], '/harbour/2026-11/used'],
    [['show', `${at}/harbour/logs?level=error`], '/harbour/logs?level=error'],
    [['find', 'full', 'disk'], '/?find=full+disk'],
  ])('is by %j the text at %s', async (args, path) => {
    const tool = using()

    expect(await tool.reflex(...args)).toBe(0)
    expect(await tool.last()).toBe(`GET ${at}${path}`)
    expect(tool.asked[0]?.headers.get('accept')).toBe('text/markdown')
    expect(tool.asked[0]?.headers.get('authorization')).toBeNull()
    expect(tool.asked[0]?.headers.get('cookie')).toBe('reflex-zone=Asia/Tokyo')
    expect(tool.said).toEqual(['It is so.'])
  })

  it('comes from the Reflex that it is told of, which is shown the key', async () => {
    const env = { REFLEX_URL: 'https://reflex.example', REFLEX_KEY: 'secret' }
    const tool = using(undefined, env)
    await tool.reflex('show', 'harbour')

    expect(await tool.last()).toBe('GET https://reflex.example/harbour')
    expect(tool.asked[0]?.headers.get('authorization')).toBe('Bearer secret')
  })

  it('is what the tool can do, when it is asked for nothing', async () => {
    for (const args of [[], ['help'], ['--help'], ['take', '-h'], ['--help', '--version']]) {
      const tool = using()

      expect(await tool.reflex(...args)).toBe(0)
      expect(tool.said).toEqual([HELP])
      expect(tool.asked).toHaveLength(0)
    }
  })
})

describe('what an agent does', () => {
  it.each([
    [['alive', 'harbour/51'], '51', '{"agent":"mender-1","does":"alive"}'],
    [['done', 'harbour/51', '1.0.5'], '51', '{"agent":"mender-1","does":"done","version":"1.0.5"}'],
    [
      [
        'done',
        'harbour/51',
        '1.0.5',
        '--found',
        'No folder.',
        '--noticed',
        'could not open a room',
      ],
      '51',
      '{"agent":"mender-1","does":"done","version":"1.0.5","found":"No folder.","noticed":"could not open a room"}',
    ],
    [
      ['answer', 'harbour/51/errors', 'It', 'grew.'],
      '51/errors',
      '{"agent":"mender-1","does":"answer","words":"It grew."}',
    ],
    [
      ['answer', `${at}/harbour/51/errors`, '-'],
      '51/errors',
      String.raw`{"agent":"mender-1","does":"answer","words":"- One of two.\n- The other."}`,
    ],
    [
      ['back', 'harbour/51', 'I may not.', '--as', 'mender-2'],
      '51',
      '{"agent":"mender-2","does":"give back","why":"I may not."}',
    ],
    [
      ['ask', 'harbour/51', 'Which?', '--choice', 'Ours', '--choice', 'Theirs'],
      '51',
      '{"agent":"mender-1","does":"ask","words":"Which?","choices":["Ours","Theirs"],"pick":0}',
    ],
  ])('is told by %j', async (args, task, body) => {
    const tool = using(undefined, me)

    expect(await tool.reflex(...args)).toBe(0)
    expect(await tool.last()).toBe(`POST ${at}/harbour/queue/${task} ${body}`)
    expect(tool.said).toEqual(['It is so.'])
  })

  it('is to take a task, and then it sees all that is known of it', async () => {
    const tool = using(
      [
        [200, 'It is yours.'],
        [200, '# Downloads fill the disk.\n'],
      ],
      me,
    )

    expect(await tool.reflex('take', 'harbour/51')).toBe(0)
    expect(tool.said).toEqual(['It is yours.', '', '# Downloads fill the disk.'])
    expect(await tool.last()).toBe(`GET ${at}/harbour/51`)
  })

  it.each([
    ['mona/harbour/51', '/mona/harbour/queue/51', '/mona/harbour/51'],
    ['4-ports/harbour/51/errors', '/4-ports/harbour/queue/51/errors', '/4-ports/harbour/51/errors'],
    ['mona/queue/51', '/mona/queue/queue/51', '/mona/queue/51'],
    ['harbour/2026-11/used', '/harbour/queue/2026-11/used', '/harbour/2026-11/used'],
    ['harbour/errors/12', '/harbour/queue/errors/12', '/harbour/errors/12'],
    ['tram/measured/opening', '/tram/queue/measured/opening', '/tram/measured/opening'],
    [
      'mona/tram/measured/opening-2',
      '/mona/tram/queue/measured/opening-2',
      '/mona/tram/measured/opening-2',
    ],
  ])('finds the project in %s, with an account or without', async (address, queue, about) => {
    const answers: [number, string][] = [
      [200, 'It is yours.'],
      [200, '# It is so.'],
    ]
    const tool = using(answers, me)

    expect(await tool.reflex('take', address)).toBe(0)
    expect(tool.asked.map(({ method, url }) => `${method} ${url}`)).toEqual([
      `POST ${at}${queue}`,
      `GET ${at}${about}`,
    ])
  })

  it('shows nothing of a task that another agent has', async () => {
    const tool = using([[409, 'Nothing changed: another agent has it.']], me)

    expect(await tool.reflex('take', 'harbour/51')).toBe(1)
    expect(tool.asked).toHaveLength(1)
    expect(tool.complained).toEqual(['Nothing changed: another agent has it.'])
  })

  it('asks why for the person whom it works for, and so without a name', async () => {
    const tool = using()

    expect(await tool.reflex('why', 'harbour/51/errors')).toBe(0)
    expect(await tool.last()).toBe(`POST ${at}/harbour/51/errors does=why`)
  })
})

describe('work that starts by itself', () => {
  it('is of one project, by the agent that stands after two dashes', async () => {
    const tool = using()

    expect(await tool.reflex('work', 'harbour', '--', 'claude', '-p')).toBe(2)
    expect(tool.complained).toEqual(['There is no program claude here.'])
  })

  it.each([
    [['harbour'], 'Say for what, and who does it: reflex work harbour -- claude -p.'],
    [['--', 'claude'], 'Say for what, and who does it: reflex work harbour -- claude -p.'],
    [['a', 'b', '--', 'c'], 'Say for what, and who does it: reflex work harbour -- claude -p.'],
    [['a', '--a-day', '0', '--', 'c'], '--a-day and --hours are whole numbers from 1.'],
    [['a', '--hours', 'two', '--', 'c'], '--a-day and --hours are whole numbers from 1.'],
    [['a', '--often', '--', 'c'], 'There is no option --often.'],
    [['https://reflex.example/a', '--', 'c'], expect.stringContaining('another Reflex')],
  ])('is not begun by %j', async (args, why) => {
    const tool = using()

    expect(await tool.reflex('work', ...args)).toBe(2)
    expect([tool.asked, tool.complained]).toEqual([[], [why]])
  })

  it('is explained as any other command', async () => {
    const tool = using()

    expect(await tool.reflex('work', '--help')).toBe(0)
    expect(tool.said).toEqual([HELP])
  })
})

describe('waiting for a person to choose', () => {
  const ask = ['ask', 'harbour/51', 'Which?', '--choice', 'Ours', '--choice', 'Theirs', '--wait']

  it('goes on until somebody did, also when Reflex is away for a while', async () => {
    const [open, chosen] = [
      [202, 'Nobody has chosen yet.'],
      [200, 'Somebody chose "Ours".'],
    ] as const
    const tool = using([open, open, null, chosen], me)

    expect(await tool.reflex(...ask)).toBe(0)
    expect(tool.said).toEqual(['Nobody has chosen yet.', 'Somebody chose "Ours".'])
    expect(tool.waited).toEqual([15_000, 15_000, 15_000])
    expect(new Set(await Promise.all(tool.asked.map((one) => one.text()))).size).toBe(1)
  })

  it('is over at once when somebody had chosen, or when it is refused', async () => {
    for (const [answer, end] of [
      [[200, 'Somebody chose "Ours".'], 0],
      [[409, 'Nothing changed: take it first.'], 1],
    ] as const) {
      const tool = using([answer], me)

      expect(await tool.reflex(...ask)).toBe(end)
      expect(tool.waited).toEqual([])
    }
  })
})

describe('waiting for something to take', () => {
  const [none, one] = [
    [202, '# No tasks can be taken.'],
    [200, '# One task can be taken.'],
  ] as const

  it('goes on without a word until there is a task', async () => {
    const tool = using([none, null, none, one])

    expect(await tool.reflex('list', 'harbour', '--wait')).toBe(0)
    expect(tool.said).toEqual(['# One task can be taken.'])
    expect(tool.waited).toEqual([15_000, 15_000, 15_000])
    expect(await tool.last()).toBe(`GET ${at}/harbour/queue`)
  })

  it('is over at once when there is one, or when nobody answers', async () => {
    for (const [answer, end] of [
      [one, 0],
      [null, 1],
    ] as const) {
      const tool = using([answer])

      expect(await tool.reflex('list', '--wait')).toBe(end)
      expect(tool.waited).toEqual([])
    }
  })

  it('is not what list does by itself', async () => {
    const tool = using([none])

    expect(await tool.reflex('list')).toBe(0)
    expect(tool.said).toEqual(['# No tasks can be taken.'])
  })
})

describe('the version of the command', () => {
  it.each(['--version', '-v'])('is told by %s, and Reflex is not asked', async (option) => {
    const tool = using()

    expect(await tool.reflex(option)).toBe(0)
    expect(tool.said).toEqual(['1.4.2'])
    expect(tool.asked).toHaveLength(0)
  })
})

describe('what does not work', () => {
  it.each([
    [
      [401, 'This takes the key of its makers.'],
      'This takes the key of its makers. Set REFLEX_KEY.',
    ],
    [[404, 'There is nothing here.'], 'There is nothing here.'],
    [
      null,
      `No Reflex answers at ${at}. Set REFLEX_URL when yours is elsewhere, or start one:\nhttps://github.com/webbertakken/reflex/blob/main/docs/instructions/open-a-reflex.md`,
    ],
  ] as const)('is told when Reflex answers %j', async (answer, complaint) => {
    const tool = using([answer])

    expect(await tool.reflex('show')).toBe(1)
    expect(tool.said).toEqual([])
    expect(tool.complained).toEqual([complaint])
  })

  it.each([
    [['mend'], 'There is no command mend.'],
    [['toString'], 'There is no command toString.'],
    [['show', 'harbour', '51'], 'show takes one address.'],
    [['why'], 'Say at which fact: reflex why harbour/51/errors.'],
    [['take'], 'Say which task: reflex take harbour/51.'],
    [['take', 'harbour'], 'harbour is no task: that is one like harbour/51.'],
    [['take', 'mona/harbour'], 'mona/harbour is no task: that is one like harbour/51.'],
    [['take', 'harbour/51', 'now'], 'take takes an address alone.'],
    [['done', 'harbour/51'], 'done needs its version as well.'],
    [['done', 'harbour/51', '1.0.5', '--wait'], 'Only ask and list have --wait.'],
    [['show', 'harbour', '--wait'], 'Only ask and list have --wait.'],
    [['alive', 'harbour/51', '--choice', 'Ours'], 'Only ask has --choice.'],
    [['back', 'harbour/51', 'No.', '--found', 'It'], 'Only done has --found and --noticed.'],
    [['take', 'harbour/51', '--noticed', 'saw it'], 'Only done has --found and --noticed.'],
    [['show', 'http://'], 'http:// is no address.'],
    [
      ['take', 'https://reflex.example/harbour/51'],
      `https://reflex.example/harbour/51 is of another Reflex than ${at}. Set REFLEX_URL to ask that.`,
    ],
    [
      ['done', 'harbour/51', '--version', '1.0.5'],
      '--version stands alone, and says which version of reflex this is.',
    ],
    [['show', '--as'], "Option '--as <value>' argument missing"],
    [['show', '--loud'], 'There is no option --loud.'],
  ])('is a wrong command: %j', async (args, complaint) => {
    const tool = using(undefined, me)

    expect(await tool.reflex(...args)).toBe(2)
    expect(tool.complained).toEqual([expect.stringContaining(complaint)])
    expect(tool.asked).toHaveLength(0)
  })

  it('is told of the Reflex that somebody named, and not how to start one', async () => {
    const tool = using([null], { REFLEX_URL: 'https://reflex.example' })

    expect(await tool.reflex('show')).toBe(1)
    expect(tool.complained).toEqual([
      'No Reflex answers at https://reflex.example. REFLEX_URL says where.',
    ])
  })

  it('is to take a task without a name, for two of one name would both have it', async () => {
    const tool = using()

    expect(await tool.reflex('take', 'harbour/51')).toBe(2)
    expect(tool.complained).toEqual([
      'Say who you are, for each session has a name of its own. Go on with: --as agent-7f3a',
    ])
  })

  it('is an address of Reflex that is none', async () => {
    const tool = using(undefined, { REFLEX_URL: 'reflex' })

    expect(await tool.reflex('show')).toBe(2)
    expect(tool.complained).toEqual([`REFLEX_URL has to be an address like ${at}.`])
  })
})

// docs/specs/012-command-line/commands.md, "What it can do"
describe('a vocabulary', () => {
  it('goes from its file to the project', async () => {
    const tool = using([[204, '']])

    expect(await tool.reflex('vocabulary', 'harbour', 'words.ts')).toBe(0)
    expect(await tool.last()).toBe(`PUT ${at}/harbour {"users":"visits"}`)
    expect(tool.said).toEqual(['Reflex knows what harbour may tell.'])
  })

  it.each([
    ['refuses it', [400, 'users has to be there'], 'words.ts', 'users has to be there'],
    ['is away', null, 'words.ts', 'No Reflex answers'],
    ['is asked nothing, for the file holds none', null, 'empty.ts', 'has to export a vocabulary'],
    ['is asked nothing, for there is no file', null, 'gone.ts', 'gone.ts cannot be read'],
  ] as const)('is not handed over when Reflex %s', async (_, answer, file, why) => {
    const tool = using([answer])

    expect(await tool.reflex('vocabulary', 'harbour', file)).toBe(1)
    expect(tool.complained.join('\n')).toContain(why)
    expect(tool.said).toEqual([])
  })

  it.each([[[]], [['harbour']], [['harbour', 'a.ts', 'b.ts']]])(
    'needs a project and a file, and not %j',
    async (words) => {
      const tool = using()

      expect(await tool.reflex('vocabulary', ...words)).toBe(2)
      expect(tool.asked).toEqual([])
    },
  )

  it('goes to no other Reflex than the one that is named', async () => {
    const tool = using()

    expect(await tool.reflex('vocabulary', 'https://reflex.example/harbour', 'words.ts')).toBe(2)
  })
})

const facePut = (picture: string | null) =>
  `PUT ${at}/mona/harbour/face ${JSON.stringify({ name: 'The harbour', picture })}`

// docs/specs/010-places/face.md, "How it is kept"
describe('the face of a project', () => {
  it('goes to the project with its name, and with its picture as a page shows it', async () => {
    const tool = using([
      [200, 'It is known by that from now on.'],
      [200, ''],
      [200, ''],
    ])
    expect(await tool.reflex('face', 'mona/harbour', 'The harbour', 'art/logo.svg')).toBe(0)
    expect(await tool.last()).toBe(facePut(`data:image/svg+xml;base64,${btoa('art/logo.svg')}`))
    expect(tool.said).toEqual(['It is known by that from now on.'])

    await tool.reflex('face', 'mona/harbour', 'The harbour', 'LOGO.PNG')
    expect(await tool.last()).toBe(facePut(`data:image/png;base64,${btoa('LOGO.PNG')}`))
    await tool.reflex('face', 'mona/harbour', 'The harbour')
    expect(await tool.last()).toBe(facePut(null))
  })

  it('stays here when its picture is none, or cannot be read', async () => {
    const tool = using([])

    expect(await tool.reflex('face', 'harbour', 'Harbour', 'logo.webp')).toBe(1)
    expect(await tool.reflex('face', 'harbour', 'Harbour', 'gone.svg')).toBe(1)
    expect(tool.complained).toEqual([
      'logo.webp has to end in .svg or .png.',
      'gone.svg cannot be read: Error: no such file',
    ])
  })

  it('needs a project of this Reflex and a name', async () => {
    const tool = using([])

    expect(await tool.reflex('face', 'harbour')).toBe(2)
    expect(await tool.reflex('face', 'harbour', 'Harbour', 'logo.svg', 'more')).toBe(2)
    expect(await tool.reflex('face', 'https://reflex.example/harbour', 'Harbour')).toBe(2)
  })
})

// docs/specs/006-counting/names.md, "How it reaches Reflex"
describe('the names of events', () => {
  it('go from their file to the project, and what it says comes back', async () => {
    const tool = using([[200, 'Each of its 7 events has a name.']])

    expect(await tool.reflex('names', 'mona/harbour', 'names.ts')).toBe(0)
    expect(await tool.last()).toBe(`PUT ${at}/mona/harbour/names {"names":[]}`)
    expect(tool.said).toEqual(['Each of its 7 events has a name.'])
  })

  it('stay where they are when the file has none, or when Reflex refuses them', async () => {
    const tool = using([[400, 'names.0: ticket, sell is no event of the vocabulary']])

    expect(await tool.reflex('names', 'harbour', 'empty.ts')).toBe(1)
    expect(await tool.reflex('names', 'harbour', 'names.ts')).toBe(1)
    expect(tool.complained).toEqual([
      'empty.ts has to export names, or to be JSON.',
      'names.0: ticket, sell is no event of the vocabulary',
    ])
  })

  it('need a project and a file', async () => {
    const tool = using()

    expect(await tool.reflex('names', 'harbour')).toBe(2)
    expect(tool.complained).toEqual(['Say of what: reflex names harbour src/names.ts.'])
  })
})
