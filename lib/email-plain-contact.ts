/**
 * Phone numbers and e-mail addresses in outgoing HTML mail.
 *
 * They are plain text: no `tel:` / `mailto:` / `sms:` links. A zero-width
 * character would also stop Gmail from autolinking, but it is copied to the
 * clipboard and then breaks paste into the dialer or a mail client. Pieces
 * are therefore split into adjacent spans only — the copied string is the
 * original value, with nothing inserted.
 *
 * That span split does not reliably stop Gmail (web or app). Gmail linkifies
 * the visible text after tags are joined. Apple Mail / iOS honor the
 * format-detection meta tag; the `x-apple-data-detectors` and `tel:`/`mailto:`
 * CSS is the fallback when a client injects a link anyway, and it does not
 * match ordinary https links (photo upload, gallery, admin).
 */

const BODY_TEXT_COLOR = "#333333"

const CONTACT_STYLE = `color: ${BODY_TEXT_COLOR}; text-decoration: none;`

export const FORMAT_DETECTION_META =
  '<meta name="format-detection" content="telephone=no, email=no, address=no, date=no">'

const DATA_DETECTOR_CSS = `
a[x-apple-data-detectors],
a[x-apple-data-detectors] span,
a[href^="tel:"],
a[href^="mailto:"],
a[href^="sms:"] {
  color: ${BODY_TEXT_COLOR} !important;
  text-decoration: none !important;
  font-size: inherit !important;
  font-family: inherit !important;
  font-weight: inherit !important;
  line-height: inherit !important;
  border-bottom: none !important;
  pointer-events: none !important;
  cursor: default !important;
}
`.trim()

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

/**
 * Split on "@", ".", whitespace, and every third digit. Separators stay in
 * their own pieces so concatenating the pieces reproduces `value`.
 */
function contactPieces(value: string): string[] {
  const parts: string[] = []
  let buf = ""
  let digits = 0

  const flush = () => {
    if (buf.length > 0) parts.push(buf)
    buf = ""
    digits = 0
  }

  for (const ch of value) {
    if (ch === "@" || ch === "." || /\s/u.test(ch)) {
      flush()
      parts.push(ch)
      continue
    }
    if (ch >= "0" && ch <= "9") {
      if (digits === 3) flush()
      buf += ch
      digits += 1
      continue
    }
    if (digits > 0) flush()
    buf += ch
  }
  flush()
  return parts
}

/** Phone or e-mail as selectable body text, not a link. */
export function plainContactHtml(value: string): string {
  const inner = contactPieces(value)
    .map((part) => `<span style="${CONTACT_STYLE}">${escapeHtml(part)}</span>`)
    .join("")
  return `<span style="${CONTACT_STYLE}">${inner}</span>`
}

/** Full document so the format-detection meta and detector CSS have a head. */
export function wrapEmailDocument(fragment: string): string {
  return `<!DOCTYPE html>
<html lang="cs">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
${FORMAT_DETECTION_META}
<style type="text/css">
${DATA_DETECTOR_CSS}
</style>
</head>
<body x-apple-data-detectors="false">
${fragment}
</body>
</html>`
}
