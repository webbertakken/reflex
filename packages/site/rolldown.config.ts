import type { BuildOptions, Plugin } from 'rolldown'
import { dts } from 'rolldown-plugin-dts'
import own from './package.json' with { type: 'json' }

const cwd = new URL('.', import.meta.url).pathname

/** What a site installs. While it is private no registry takes it. */
const installed = {
  name: 'reflex-site',
  version: '0.0.0',
  private: true,
  license: own.license,
  repository: 'github:webbertakken/reflex',
  type: 'module',
  exports: {
    '.': { types: './index.d.ts', default: './index.js' },
    './page': { types: './page.d.ts', default: './page.js' },
  },
  dependencies: { valibot: own.dependencies.valibot },
}

const packageFile: Plugin = {
  name: 'the package.json of what a site installs',
  generateBundle() {
    const source = `${JSON.stringify(installed, null, 2)}\n`
    this.emitFile({ type: 'asset', fileName: 'package.json', source })
  },
}

/** A folder that a site installs as it is, with its types: docs/specs/009-sending/site.md. */
export default {
  cwd,
  input: { index: 'src/index.ts', page: 'page/index.ts' },
  external: Object.keys(installed.dependencies),
  plugins: [dts({ generator: 'tsrs', cwd }), packageFile],
  output: { dir: 'dist', format: 'esm', chunkFileNames: '[name].js', cleanDir: true },
} satisfies BuildOptions
