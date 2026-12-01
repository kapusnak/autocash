/**
 * Phone numbers and e-mail addresses in outgoing HTML mail.
 *
 * Each value is one `<a>` with no `href`. Gmail and most clients skip
 * autolinking text that is already inside an anchor, and an anchor without
 * `href` is not a clickable link. Pieces stay in adjacent spans inside that
 * single anchor so the copied string is exactly the original value — no
 * zero-width characters and no extra whitespace between the spans.
 *
 * Apple Mail / iOS also get the format-detection meta tag. The
 * `x-apple-data-detectors` and `tel:`/`mailto:`/`sms:` CSS only restyles a
 * link the client injects; it does not match ordinary https links.
 */

const BODY_TEXT_COLOR = "#333333"

const CONTACT_STYLE = `color: ${BODY_TEXT_COLOR}; text-decoration: none;`

/** No `href`: the anchor blocks autolinking and is not itself a link. */
const CONTACT_ANCHOR_STYLE =
  "color:#333333;text-decoration:none;cursor:text;pointer-events:none;"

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

/** Phone or e-mail as selectable body text inside a non-link anchor. */
export function plainContactHtml(value: string): string {
  const inner = contactPieces(value)
    .map((part) => `<span style="${CONTACT_STYLE}">${escapeHtml(part)}</span>`)
    .join("")
  return `<a style="${CONTACT_ANCHOR_STYLE}">${inner}</a>`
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
