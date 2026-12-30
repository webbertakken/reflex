import { GitHub, type Person } from '@reflex/sign-in'
import { now, open, visit, vocabulary } from './try-door.ts'

// A browser before the door, for the tests of whatever a person does there.

export const host = 'https://reflex.example'
export const accept = 'text/html,*/*;q=0.8'
/** Mona, as GitHub knows her. */
export const mona: Person = { number: 583231, name: 'mona' }

/** A hosted Reflex on which an account expects mona, and a browser with its cookies. */
export const withMona = async ({
  isExpected = true,
  mayOpen = false,
  isOpen = false,
  says = mona,
  hasNoPass = false,
}: {
  readonly isExpected?: boolean
  readonly mayOpen?: boolean
  readonly isOpen?: boolean
  readonly says?: Person | null
  readonly hasNoPass?: boolean
} = {}) => {
  const told = { says }
  const asked: string[] = []
  const github = GitHub.as({
    id: 'an app',
    secret: 'a secret',
    ask: async (address) =>
      address.endsWith('/user')
        ? Response.json({ id: told.says?.number, login: told.says?.name })
        : Response.json(
            told.says === null
              ? { error: 'incorrect_client_credentials' }
              : { access_token: 'a token' },
          ),
  })
  const opened = open({
    signIn: {
      isForEverybody: isOpen,
      mayOpen: (number) => mayOpen && number === mona.number,
      github,
    },
    around: (inside) => ({
      ...inside,
      ...(hasNoPass && { passFor: async () => null }),
      comesIn: (token, at) => {
        asked.push(token)
        return inside.comesIn(token, at)
      },
    }),
  })
  if (isExpected) opened.accounts.letIn('mona', 'Mona', now)
  await opened.put(vocabulary)
  await opened.post({ ...visit, errors: [{ step: 'pull' }] })
  opened.logged.length = 0

  const jar = new Map<string, string>()
  const browse = async (path: string, init: RequestInit = {}) => {
    const headers = new Headers({ accept, ...Object.fromEntries(new Headers(init.headers)) })
    headers.set('cookie', [...jar].map((pair) => pair.join('=')).join('; '))
    const answer = await opened.door(new Request(new URL(path, host), { ...init, headers }))
    for (const cookie of answer.headers.getSetCookie()) {
      const [, name = '', value = ''] = /^([^=]+)=([^;]*)/.exec(cookie) ?? []
      if (value === '') jar.delete(name)
      else jar.set(name, value)
    }
    return {
      status: answer.status,
      to: answer.headers.get('location'),
      headers: answer.headers,
      page: await answer.text(),
    }
  }
  /** Goes to GitHub, and gives the address by which that sends somebody back. */
  const goToGitHub = async (
    path = '/_/sign-in?to=%2Fmona%2Fharbour%2F1',
    answer = 'code=a+code',
  ) => {
    const { to } = await browse(path)
    const state = new URL(String(to)).searchParams.get('state')
    return `/_/signed-in?${answer}&state=${state}`
  }
  const signIn = async () => browse(await goToGitHub())
  const decide = (headers: HeadersInit) =>
    browse('/mona/harbour/1', {
      method: 'POST',
      body: new URLSearchParams({ does: 'repair' }),
      headers,
    })

  return { ...opened, asked, jar, browse, goToGitHub, signIn, decide }
}

/** Somebody who is signed in to a hosted Reflex, on the page of mona's account. */
export const signedIn = async (setting: Parameters<typeof withMona>[0] = {}) => {
  const reflex = await withMona(setting)
  await reflex.signIn()
  reflex.logged.length = 0
  const does = (fields: Record<string, string>, path = '/mona') =>
    reflex.browse(path, {
      method: 'POST',
      body: new URLSearchParams(fields),
      headers: { origin: host },
    })
  return { ...reflex, does }
}
