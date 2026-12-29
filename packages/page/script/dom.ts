/** Whether other software shows this page in a frame. */
export const isFramed = window.parent !== window

/** The path under which other software hands this page on, or nothing where it stands at its own address. */
export const under = document.documentElement.dataset['under'] ?? ''

export const all = (selector: string, within: ParentNode = document): HTMLElement[] => [
  ...within.querySelectorAll<HTMLElement>(selector),
]

export const first = (selector: string, within: ParentNode = document): HTMLElement | null =>
  within.querySelector<HTMLElement>(selector)

type Made = { readonly className?: string; readonly text?: string; readonly role?: string }

export const make = <Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  { className = '', text = '', role }: Made = {},
): HTMLElementTagNameMap[Tag] => {
  const made = document.createElement(tag)
  made.className = className
  made.textContent = text
  if (role !== undefined) made.role = role
  return made
}

/** The thing, the row or the decision in which something stands. */
export const thingOf = (element: Element | null): HTMLElement | null =>
  element?.closest<HTMLElement>('.thing, .row, .decision') ?? null
