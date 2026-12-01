import { escapeHtml, plainContactHtml, wrapEmailDocument } from "@/lib/email-plain-contact"
import { PHOTO_SLOT_LABELS, PHOTO_SLOTS } from "@/lib/photo-slots"

/** Operator notice after a lead-specific photo wizard upload. */
export function buildPhotoUploadEmail(input: {
  domainTag: string
  code: string
  name: string
  phone: string
  email: string
}): { subject: string; text: string; html: string } {
  const photoCount = PHOTO_SLOTS.length
  const slotList = PHOTO_SLOTS.map((slot) => `- ${PHOTO_SLOT_LABELS[slot]}`).join("\n")
  const subject = `[${input.domainTag}] Fotky vozu (${photoCount}) — ${input.name || input.phone} — ${input.code}`
  const text = [
    `Kód poptávky: ${input.code}`,
    `Jméno: ${input.name || "—"}`,
    `Telefon: ${input.phone}`,
    `E-mail: ${input.email}`,
    "",
    "Přiložené fotky:",
    slotList,
  ].join("\n")

  const html = wrapEmailDocument(
    `
<div style="font-family: system-ui, sans-serif, Arial; font-size: 14px; color: #333333; max-width: 480px; border: 1px solid #e0e0e0; border-radius: 8px; padding: 20px;">
  <div style="color: #0d3d32; font-size: 17px; font-weight: bold; margin-bottom: 12px;">AUTOCASH — FOTKY VOZU</div>
  <p style="margin: 0 0 8px 0;"><strong>Kód:</strong> ${escapeHtml(input.code)}</p>
  <p style="margin: 0 0 8px 0;"><strong>Jméno:</strong> ${escapeHtml(input.name || "—")}</p>
  <p style="margin: 0 0 8px 0;"><strong>Telefon:</strong> ${plainContactHtml(input.phone)}</p>
  <p style="margin: 0 0 12px 0;"><strong>E-mail:</strong> ${plainContactHtml(input.email)}</p>
  <p style="margin: 0 0 6px 0;"><strong>Přílohy (${photoCount}):</strong></p>
  <ul style="margin: 0; padding-left: 18px;">
    ${PHOTO_SLOTS.map((slot) => `<li>${escapeHtml(PHOTO_SLOT_LABELS[slot])}</li>`).join("")}
  </ul>
</div>`.trim(),
  )

  return { subject, text, html }
}
