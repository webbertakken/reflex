import type { BuildOptions, Plugin } from 'rolldown'
import { dts } from 'rolldown-plugin-dts'
import own from './package.json' with { type: 'json' }

const cwd = new URL('.', import.meta.url).pathname

/** What a tool or a server installs. While it is private no registry takes it. */
const installed = {
  name: 'reflex-program',
  version: '0.0.0',
  private: true,
  license: own.license,
  repository: 'github:webbertakken/reflex',
  type: 'module',
  exports: {
    './tool': { types: './tool.d.ts', default: './tool.js' },
    './server': { types: './server.d.ts', default: './server.js' },
  },
}

const packageFile: Plugin = {
  name: 'the package.json of what a program installs',
  generateBundle() {
    const source = `${JSON.stringify(installed, null, 2)}\n`
    this.emitFile({ type: 'asset', fileName: 'package.json', source })
  },
}

/** A folder that a program installs as it is, with its types: docs/specs/009-sending/tool.md. */
export default {
  cwd,
  platform: 'node',
  input: { tool: 'tool/index.ts', server: 'server/index.ts' },
  plugins: [dts({ generator: 'tsrs', cwd }), packageFile],
  output: { dir: 'dist', format: 'esm', chunkFileNames: '[name].js', cleanDir: true },
} satisfies BuildOptions
