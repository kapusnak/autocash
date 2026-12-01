import { NextResponse } from "next/server"

import { collectPhotoFiles, photoAttachments } from "@/lib/photo-files"
import { buildPhotoUploadEmail } from "@/lib/photo-upload-email"
import { verifyPhotoToken } from "@/lib/photo-token"
import { getMailer, leadNotifyTo, mailFromAddress } from "@/lib/mailer"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

function notifyDomainTag(): string {
  const origin = (process.env.NEXT_PUBLIC_SITE_URL ?? "").trim()
  if (origin) {
    try {
      const host = new URL(origin.includes("://") ? origin : `https://${origin}`).hostname.replace(
        /^www\./,
        "",
      )
      if (host) return host
    } catch {
      /* fall through */
    }
  }
  return "autocash.cz"
}

export async function POST(req: Request) {
  let form: FormData
  try {
    form = await req.formData()
  } catch {
    return NextResponse.json({ error: "Neplatný formulář." }, { status: 400 })
  }

  const tokenRaw = form.get("token")
  const token = typeof tokenRaw === "string" ? tokenRaw.trim() : ""
  if (!token) {
    return NextResponse.json({ error: "Chybí odkaz na poptávku." }, { status: 400 })
  }

  const payload = verifyPhotoToken(token)
  if (!payload) {
    return NextResponse.json(
      { error: "Odkaz na fotky je neplatný nebo vypršel." },
      { status: 400 },
    )
  }

  const photos = collectPhotoFiles(form)
  if (!photos.ok) {
    return NextResponse.json({ error: photos.error }, { status: photos.status })
  }

  const attachments = await photoAttachments(photos.files, payload.code)

  const { subject, text, html } = buildPhotoUploadEmail({
    domainTag: notifyDomainTag(),
    code: payload.code,
    name: payload.name,
    phone: payload.phone,
    email: payload.email,
  })

  try {
    const mailer = getMailer()
    await mailer.sendMail({
      from: mailFromAddress(),
      to: leadNotifyTo(),
      replyTo: payload.email || undefined,
      subject,
      text,
      html,
      attachments,
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.error("[fotky] Odeslání selhalo:", message, err)
    return NextResponse.json(
      { error: `Odeslání fotek selhalo: ${message}` },
      { status: 500 },
    )
  }

  return NextResponse.json({ ok: true })
}
