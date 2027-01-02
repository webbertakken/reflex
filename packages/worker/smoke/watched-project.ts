import type { Namespace } from 'cloudflare:workers'
import versions from 'virtual:versions'
import { Project } from '../src/project.ts'

/** What was done, in its order. In one `workerd` a Worker and its objects share what stands here. */
const did: string[] = []

/** The object of a project as it is, which says as well when it worked out an answer. */
export class Watched extends Project {
  override async ask(version: string, method: string, asked: readonly unknown[]) {
    const answered = await super.ask(version, method, asked)
    did.push(`it worked out ${method}`)
    return answered
  }
}

type Env = { readonly PROJECT: Namespace<Watched> }

/** Asks all that the page of a project asks, at once as that does, and answers with the order of it. */
export default {
  fetch: async (_: Request, env: Env): Promise<Response> => {
    const project = env.PROJECT.getByName('harbour')
    await project.publish(JSON.stringify({ users: 'visits' }))
    await Promise.all([
      project.ask(versions.project, 'whatHappened', []).then(() => did.push('the page is begun')),
      project.ask(versions.project, 'whole', []),
    ])
    return Response.json(did)
  },
}
