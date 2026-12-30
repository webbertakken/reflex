import { describe, expect, it } from 'vitest'
import { AccountAct } from './account-act.ts'

const long = `https://relay.example/${'a'.repeat(479)}`

// docs/specs/014-accounts/accounts.md, "Its page"
describe('what somebody asks of their account', () => {
  it.each([
    ['does=key&of=makers&after=0', { does: 'key', of: 'makers', after: 0 }],
    [
      'does=replace+a+leaked+key&of=sites&after=1',
      { does: 'replace a leaked key', of: 'sites', after: 1 },
    ],
    ['does=end+old+keys&of=sites', { does: 'end old keys', of: 'sites' }],
    ['does=let+in&name=+hubot+', { does: 'let in', name: 'hubot' }],
    ['does=let+in&name=octocat_company', { does: 'let in', name: 'octocat_company' }],
    ['does=expect+no+more&name=hubot', { does: 'expect no more', name: 'hubot' }],
    ['does=take+out&number=480938', { does: 'take out', number: 480938 }],
    ['does=listen&address=https://a.example/x', { does: 'listen', address: 'https://a.example/x' }],
    ['does=listen&address=', { does: 'listen', address: '' }],
    ['does=end&what=+mona/harbour+', { does: 'end', what: 'mona/harbour' }],
    ['does=take+back&what=mona', { does: 'take back', what: 'mona' }],
  ])('is read from %s', (form, read) => {
    expect(AccountAct.read(form)).toEqual({ read })
  })

  it.each([
    [
      '',
      'does has to be key, replace a leaked key, end old keys, let in, expect no more, take out, listen, end or take back',
    ],
    ['does=key&of=all', 'of has to be makers or sites'],
    ['does=let+in&name=', 'name has to be a name at GitHub'],
    ['does=let+in&name=a/b', 'name has to be a name at GitHub'],
    [`does=let+in&name=${'a'.repeat(101)}`, 'name has to be a name at GitHub'],
    ['does=take+out&number=mona', 'number has to be a number of GitHub, such as 583231'],
    ['does=take+out&number=0', 'number has to be a number of GitHub, such as 583231'],
    ['does=listen&address=relay', 'address has to be an address with https'],
    ['does=listen&address=http://relay.example', 'address has to be an address with https'],
    ['does=listen&address=https://a:b@relay.example', 'address has to be an address with https'],
    [`does=listen&address=${long}`, 'address has to be at most 500 characters'],
    [
      `does=end&what=${'a'.repeat(82)}`,
      'what has to be the name of an account, or of a project such as mona/harbour',
    ],
    ['does=key&of=makers&after=now', 'after has to be a moment, or 0'],
    ['does=key&of=makers&after=0&as=me', 'it has an unknown field: as'],
  ])('is refused as %s', (form, refused) => {
    expect(AccountAct.read(form)).toEqual({ refused })
  })
})
