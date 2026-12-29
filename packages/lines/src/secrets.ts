const BLANKED = '<redacted>'

const NAMES =
  '(?:token|access_token|refresh_token|auth_token|id_token|secret|client_secret|password|passwd|pwd|apikey|api_key|api-key|x-api-key)'

/** A whole key block goes before anything inside it, and a header before its bearer. */
const SECRETS: readonly (readonly [RegExp, string])[] = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, BLANKED],
  [/\b(authorization\s*[=:]\s*)(?:basic|bearer|token|digest)\s+[^\s,;"'}]+/gi, `$1${BLANKED}`],
  [/\b(bearer\s+)[\w.~+/=-]{8,}/gi, `$1${BLANKED}`],
  [/\beyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]*/g, BLANKED],
  [/\bsk-[\w-]{16,}/g, BLANKED],
  [/\bgh[pousr]_\w{20,}/g, BLANKED],
  [/\bgithub_pat_\w{20,}/g, BLANKED],
  [/\bxox[abprs]-[\w-]{10,}/g, BLANKED],
  [/\bAKIA[0-9A-Z]{16}\b/g, BLANKED],
  [new RegExp(`("${NAMES}"\\s*:\\s*")[^"]*(")`, 'gi'), `$1${BLANKED}$2`],
  [new RegExp(`\\b(${NAMES}\\s*[=:]\\s*")[^"]*(")`, 'gi'), `$1${BLANKED}$2`],
  [new RegExp(`\\b(${NAMES}'?\\s*[=:]\\s*')[^']*(')`, 'gi'), `$1${BLANKED}$2`],
  // The look ahead takes the space itself, or the search would step around it.
  [new RegExp(`\\b(${NAMES}\\s*[=:]\\s*)(?!\\s*${BLANKED})[^\\s,;&"'}]+`, 'gi'), `$1${BLANKED}`],
  [/("authorization"\s*:\s*")[^"]*(")/gi, `$1${BLANKED}$2`],
  [/\b(authorization\s*[=:]\s*)(?!\s*<redacted>)[^,;"'}\n]+/gi, `$1${BLANKED}`],
]

/** What must never be kept of a line, whoever wrote it: docs/specs/011-logs/logs.md, "Secrets". */
export const Secrets = {
  blank: (text: string): string =>
    SECRETS.reduce((words, [secret, blanked]) => words.replace(secret, blanked), text),
} as const
