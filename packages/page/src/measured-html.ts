import { Wording, type MeasuredPage, type MeasurementPage } from '@reflex/handover'
import { html, type Html } from './html.ts'
import { measuredPageOf } from './measured.ts'
import { measurementPageOf } from './measurement.ts'
import { Sentence } from './sentence.ts'
import { shell, type Setting } from './shell.ts'

/** What is measured in a project, or one measurement behind that, around what such a page tells. */
const aroundMeasured = (
  page: Pick<MeasuredPage, 'project' | 'says'>,
  { path, main }: { readonly path?: string; readonly main: Html },
  setting: Setting,
): string => {
  const { project, says } = page
  const itself = `/${project}/measured`
  const asText = new URLSearchParams({ ...setting.asked, as: 'text' })
  return shell(
    {
      title: `${Wording.text(says)} ${project}. Reflex`,
      asText: `${path === undefined ? itself : `${itself}/${path}`}?${asText}`,
      look: 'measured',
      whose: html`<a href="/${project}">${Sentence.name(project)}</a>${
          path === undefined
            ? html`<span class="wide" aria-hidden="true">/</span
                ><b class="wide">What is measured</b>`
            : html`<span aria-hidden="true">/</span><a href="${itself}">What is measured</a>`
        }`,
      main,
    },
    setting,
  )
}

/** The pages of what is measured, whole: docs/specs/015-measurements/measurements.md, "On the pages". */
export const MeasuredHtml = {
  /** What is measured in a project. */
  of: (page: MeasuredPage, setting: Setting): string =>
    aroundMeasured(page, { main: measuredPageOf(page) }, setting),

  /** One measurement, with its rounds. */
  ofOne: (page: MeasurementPage, setting: Setting): string =>
    aroundMeasured(page, { path: page.path, main: measurementPageOf(page) }, setting),
} as const
