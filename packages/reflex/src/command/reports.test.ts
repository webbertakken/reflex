import { describe, expect, it } from 'vitest'
import { using, type Answered } from './try-run.ts'

const at = 'http://localhost:8787'
const me = { REFLEX_AGENT: 'mender-1' }

// docs/specs/016-reports/reports.md, "Whose turn it is"
describe('the picture of a report', () => {
  const jpeg = [200, 'its bytes', 0, 'image/jpeg'] satisfies Answered

  it.each([
    [['harbour/reports/12', 'seen'], '/harbour/reports/12/picture', 'seen.jpg'],
    [['mona/harbour/reports/12', 'a.jpeg'], '/mona/harbour/reports/12/picture', 'a.jpeg'],
    [
      ['mona/harbour/reports/12/answers/1', 'after'],
      '/mona/harbour/reports/12/answers/1/picture',
      'after.jpg',
    ],
  ])('goes to a file by %j', async (args, path, file) => {
    const tool = using([jpeg], { REFLEX_KEY: 'secret' })

    expect(await tool.reflex('picture', ...args)).toBe(0)
    expect(await tool.last()).toBe(`GET ${at}${path}`)
    expect(tool.asked[0]?.headers.get('authorization')).toBe('Bearer secret')
    expect([...tool.written]).toEqual([[file, 'its bytes']])
    expect(tool.said).toEqual([`The picture is in ${file}.`])
  })

  it('has the ending of its file when nobody knows what it is', async () => {
    const tool = using()

    expect(await tool.reflex('picture', 'harbour/reports/12', 'seen')).toBe(0)
    expect([...tool.written.keys()]).toEqual(['seen'])
  })

  it.each([
    [[404, 'There is nothing here.'] as const, 'There is nothing here.'],
    [null, 'No Reflex answers at http://localhost:8787.'],
  ])('is not there when Reflex says %j', async (answer, why) => {
    const tool = using([answer])

    expect(await tool.reflex('picture', 'harbour/reports/12', 'seen')).toBe(1)
    expect(tool.complained[0]).toContain(why)
    expect(tool.written.size).toBe(0)
  })

  it('says so when it cannot be written', async () => {
    const tool = using([jpeg])

    expect(await tool.reflex('picture', 'harbour/reports/12', '/no/seen')).toBe(1)
    expect(tool.complained).toEqual(['/no/seen.jpg cannot be written: Error: no such folder'])
  })

  it.each([
    [
      ['harbour/reports/12'],
      'Say of what, and where to: reflex picture harbour/reports/12 report-12.',
    ],
    [['harbour/51', 'seen'], 'harbour/51 is no report: that is one like harbour/reports/12.'],
    [
      ['https://reflex.example/harbour/reports/12', 'seen'],
      'https://reflex.example/harbour/reports/12 is of another Reflex than http://localhost:8787. Set REFLEX_URL to ask that.',
    ],
  ])('takes a report and a file, and not %j', async (args, why) => {
    const tool = using()

    expect(await tool.reflex('picture', ...args)).toBe(2)
    expect(tool.complained).toEqual([why])
  })
})

// The same, "The answer"
describe('the end of a report', () => {
  it.each([
    [
      ['done', 'mona/harbour/reports/12', '1.4.3', '--tell', 'It stays now.', '--points', '2'],
      '{"agent":"mender-1","does":"done","version":"1.4.3","tell":"It stays now.","points":2}',
    ],
    [
      ['done', 'mona/harbour/reports/12', '1.4.3', '--tell', '-', '--picture', 'after.WEBP'],
      String.raw`{"agent":"mender-1","does":"done","version":"1.4.3","tell":"- One of two.\n- The other.","picture":"data:image/webp;base64,YWZ0ZXIuV0VCUA=="}`,
    ],
    [
      ['decline', 'mona/harbour/reports/12', '--tell', 'It has to be so.'],
      '{"agent":"mender-1","does":"decline","tell":"It has to be so."}',
    ],
    [['join', 'mona/harbour/reports/12', '51'], '{"agent":"mender-1","does":"join","to":"51"}'],
    [
      ['join', 'mona/harbour/reports/12', 'reports/7', '--new'],
      '{"agent":"mender-1","does":"join","to":"reports/7","isNew":true}',
    ],
  ])('ends a report by %j', async (args, body) => {
    const tool = using(undefined, me)

    expect(await tool.reflex(...args)).toBe(0)
    expect(await tool.last()).toBe(`POST ${at}/mona/harbour/queue/reports/12 ${body}`)
  })

  it.each([
    [
      ['take', 'harbour/51', '--tell', 'It'],
      'Only done and decline have --tell, --points and --picture.',
    ],
    [['decline', 'harbour/reports/12', '--tell', 'It', '--points', '1'], 'Only done has --points.'],
    [['decline', 'harbour/reports/12', '--tell', 'It', '--new'], 'Only join has --new.'],
    [
      ['done', 'harbour/reports/12', '1.4.3', '--tell', 'It', '--points', '4'],
      '--points is 1, 2 or 3.',
    ],
    [
      ['done', 'harbour/reports/12', '1.4.3', '--points', '1'],
      '--points and --picture go with --tell, the words to whoever reported it.',
    ],
    [
      ['decline', 'harbour/reports/12'],
      'decline needs --tell, with the reason for whoever reported it.',
    ],
  ])('ends no report by %j', async (args, why) => {
    const tool = using(undefined, me)

    expect(await tool.reflex(...args)).toBe(2)
    expect(tool.complained).toEqual([why])
  })

  it.each([
    ['after.gif', 'after.gif has to end in .png, .jpg or .webp.'],
    ['gone.png', 'gone.png cannot be read: Error: no such file'],
  ])('shows no reporter what is no picture: %s', async (picture, why) => {
    const tool = using(undefined, me)
    const report = ['decline', 'harbour/reports/12', '--tell', 'It has to be so.']

    expect(await tool.reflex(...report, '--picture', picture)).toBe(1)
    expect([tool.asked, tool.complained]).toEqual([[], [why]])
  })
})
