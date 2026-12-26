import { describe, expect, it } from 'vitest'
import { BrowserName } from './browser-name.ts'

const chromium = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko)'
const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15'

describe('the name of a browser', () => {
  it.each([
    [`${chromium} Chrome/143.0.0.0 Safari/537.36`, 'chrome', '143'],
    [`${chromium} HeadlessChrome/143.0.7499.4 Safari/537.36`, 'chrome', '143'],
    [
      `${iphone} (KHTML, like Gecko) CriOS/143.0.7499.38 Mobile/15E148 Safari/604.1`,
      'chrome',
      '143',
    ],
    [`${chromium} Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0`, 'edge', '143'],
    [`${chromium} Chrome/143.0.0.0 Mobile Safari/537.36 EdgA/142.0.0.0`, 'edge', '142'],
    [`${iphone} Version/18.0 EdgiOS/141.0.0.0 Mobile/15E148 Safari/604.1`, 'edge', '141'],
    ['Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0', 'firefox', '146'],
    [`${iphone} FxiOS/146.0 Mobile/15E148 Safari/605.1.15`, 'firefox', '146'],
    [`${iphone} Version/26.1 Mobile/15E148 Safari/604.1`, 'safari', '26.1'],
  ])('of %s is %s %s', (userAgent, name, version) => {
    expect(BrowserName.of(userAgent)).toEqual({ name, version })
  })

  it.each(['', 'curl/8.17.0', 'Mozilla/5.0 (Linux; Android 4.4) Version/4.0'])(
    'is not known of %j',
    (userAgent) => {
      expect(BrowserName.of(userAgent)).toBeNull()
    },
  )
})
