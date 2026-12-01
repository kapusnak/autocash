import assert from "node:assert/strict"
import { test } from "node:test"

import { buildLeadEmails } from "./lead-email.ts"
import { plainContactHtml, wrapEmailDocument } from "./email-plain-contact.ts"
import { buildPhotoUploadEmail } from "./photo-upload-email.ts"
import { buildSharePhotoEmail } from "./photo-share.ts"

const HIDDEN_CHAR =
  /\u200B|\u200C|\u200D|\u2060|\uFEFF|\u00AD|&#8203;|&#8204;|&#8288;|&#173;|&zwnj;|&zwj;|&shy;/i

const CONTACT_LINK = /href\s*=\s*["'](?:tel:|mailto:|sms:|whatsapp:)/i
const CONTACT_ANCHOR =
  /^<a style="color:#333333;text-decoration:none;cursor:text;pointer-events:none;">/

function anchors(html: string): { attrs: string; inner: string }[] {
  return [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].map((match) => ({
    attrs: match[1] ?? "",
    inner: match[2] ?? "",
  }))
}

function visibleText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
}

function hrefs(html: string): string[] {
  return [...html.matchAll(/href\s*=\s*"([^"]*)"/gi)].map((match) => match[1] ?? "")
}

test("plain contact html copies back to the original value", () => {
  const samples = [
    "+420 776 722 175",
    "+420776722175",
    "776722175",
    "info@docasnyvykup.cz",
    "jan.novak+tag@example.com",
    "a&b@example.com",
  ]
  for (const value of samples) {
    const html = plainContactHtml(value)
    assert.equal(visibleText(html), value)
    assert.doesNotMatch(html, HIDDEN_CHAR)
    assert.doesNotMatch(html, /\shref\s*=/i)
    assert.match(html, CONTACT_ANCHOR)
    assert.equal(html.match(/<a\b/gi)?.length, 1)
    assert.ok(html.endsWith("</a>"))
    assert.match(html, /<\/span><span/)
    assert.doesNotMatch(html, /<\/span>\s+<span/)
    assert.ok(html.includes("<span"), value)
  }
  const email = plainContactHtml("info@docasnyvykup.cz")
  assert.match(email, />@</)
  assert.match(email, />\.</)
  const phone = plainContactHtml("+420 777 400 256")
  assert.equal(visibleText(phone), "+420 777 400 256")
  assert.match(phone, CONTACT_ANCHOR)
})

test("email document declares format detection and apple data detectors", () => {
  const html = wrapEmailDocument("<p>Ahoj</p>")
  assert.match(
    html,
    /<meta name="format-detection" content="telephone=no, email=no, address=no, date=no">/,
  )
  assert.match(html, /a\[x-apple-data-detectors\]/)
  assert.match(html, /x-apple-data-detectors="false"/)
  assert.match(html, /<p>Ahoj<\/p>/)
})

test("lead emails keep phones and emails as plain text and photo links clickable", () => {
  const built = buildLeadEmails({
    source: "calculator",
    phone: "+420 776 123 456",
    email: "jan@example.com",
    name: "Jan Novák",
    amount: 180000,
    vehicleModel: "Škoda Fabia",
    vehicleYear: "2018",
    vehicleMileage: "120000",
    ip: "1.2.3.4",
    photoUrl: "https://autocash.cz/fotky/token",
    photoCode: "AC-TEST",
  })

  for (const html of [built.notifyHtml, built.clientHtml]) {
    assert.match(
      html,
      /<meta name="format-detection" content="telephone=no, email=no, address=no, date=no">/,
    )
    assert.match(html, /a\[x-apple-data-detectors\]/)
    assert.doesNotMatch(html, CONTACT_LINK)
    assert.doesNotMatch(html, /https?:\/\/wa\.me/i)
    assert.doesNotMatch(html, HIDDEN_CHAR)
  }

  assert.deepEqual(hrefs(built.notifyHtml), ["https://autocash.cz/fotky/token"])
  assert.deepEqual(hrefs(built.clientHtml), ["https://autocash.cz/fotky/token"])
  assert.ok(built.notifyHtml.includes(plainContactHtml("+420 776 123 456")))
  assert.ok(built.notifyHtml.includes(plainContactHtml("jan@example.com")))
  assert.ok(built.clientHtml.includes(plainContactHtml("+420 776 722 175")))
  assert.ok(built.clientHtml.includes(plainContactHtml("info@docasnyvykup.cz")))
  for (const html of [built.notifyHtml, built.clientHtml]) {
    const plain = anchors(html).filter((anchor) => !/href\s*=/i.test(anchor.attrs))
    assert.ok(plain.length >= 1)
    for (const anchor of plain) {
      assert.match(anchor.attrs, /pointer-events:none/)
      assert.match(anchor.attrs, /cursor:text/)
      assert.equal(anchor.inner.includes("<span"), true)
      assert.doesNotMatch(anchor.inner, /<\/span>\s+<span/)
    }
  }

  const notifyText = visibleText(built.notifyHtml)
  assert.match(notifyText, /\+420 776 123 456/)
  assert.match(notifyText, /jan@example.com/)
  const clientText = visibleText(built.clientHtml)
  assert.match(clientText, /\+420 776 722 175/)
  assert.match(clientText, /info@docasnyvykup.cz/)

  assert.doesNotMatch(built.notifyText, /mailto:|tel:|sms:/)
  assert.doesNotMatch(built.clientText, /mailto:|tel:|sms:/)
  assert.match(built.notifyText, /Telefon: \+420 776 123 456/)
  assert.match(built.notifyText, /E-mail: jan@example.com/)
  assert.match(built.clientText, /Telefon: \+420 776 722 175/)
  assert.match(built.clientText, /E-mail: info@docasnyvykup.cz/)
  assert.match(built.clientText, /https:\/\/autocash\.cz\/fotky\/token/)

  const callback = buildLeadEmails({
    source: "popup",
    phone: "+420 776 123 456",
    name: "Jan Novák",
    ip: "1.2.3.4",
  })
  assert.equal(hrefs(callback.notifyHtml).length, 0)
  assert.equal(hrefs(callback.clientHtml).length, 0)
  assert.ok(callback.notifyHtml.includes(plainContactHtml("+420 776 123 456")))
  assert.ok(callback.clientHtml.includes(plainContactHtml("+420 776 722 175")))
  assert.ok(callback.clientHtml.includes(plainContactHtml("info@docasnyvykup.cz")))
  const callbackPlain = anchors(callback.notifyHtml).filter(
    (anchor) => !/href\s*=/i.test(anchor.attrs),
  )
  assert.deepEqual(
    callbackPlain.map((anchor) => visibleText(anchor.inner)),
    ["+420 776 123 456"],
  )
})

test("photo wizard emails do not link phone or email", () => {
  const uploaded = buildPhotoUploadEmail({
    domainTag: "autocash.cz",
    code: "AC-TEST",
    name: "Jan Novák",
    phone: "+420776123456",
    email: "jan@example.com",
  })
  assert.equal(
    uploaded.subject,
    "[autocash.cz] Fotky vozu (9) — Jan Novák — AC-TEST",
  )
  assert.match(uploaded.text, /Telefon: \+420776123456/)
  assert.match(uploaded.text, /E-mail: jan@example.com/)
  assert.doesNotMatch(uploaded.text, /mailto:|tel:|sms:/)
  assert.equal(hrefs(uploaded.html).length, 0)
  assert.doesNotMatch(uploaded.html, CONTACT_LINK)
  assert.doesNotMatch(uploaded.html, HIDDEN_CHAR)
  assert.ok(uploaded.html.includes(plainContactHtml("+420776123456")))
  assert.ok(uploaded.html.includes(plainContactHtml("jan@example.com")))
  assert.match(visibleText(uploaded.html), /\+420776123456/)
  assert.match(visibleText(uploaded.html), /jan@example.com/)
  assert.match(uploaded.html, /name="format-detection"/)

  const shared = buildSharePhotoEmail({
    code: "SD-AB12",
    name: "Jan Novák",
    phone: "+420 776 123 456",
    note: "K poptávce z pondělí",
    domainTag: "autocash.cz",
  })
  assert.equal(hrefs(shared.html).length, 0)
  assert.doesNotMatch(shared.html, CONTACT_LINK)
  assert.doesNotMatch(shared.html, HIDDEN_CHAR)
  assert.ok(shared.html.includes(plainContactHtml("+420 776 123 456")))
  assert.equal(
    anchors(shared.html).filter((anchor) => /href\s*=/i.test(anchor.attrs)).length,
    0,
  )
  assert.match(visibleText(shared.html), /\+420 776 123 456/)
  assert.match(shared.text, /Telefon: \+420 776 123 456/)
  assert.doesNotMatch(shared.text, /mailto:|tel:|sms:/)
})
