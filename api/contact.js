import { handle, json, HttpError, sendEmail } from "./_lib.js";

// The contact and sponsorship forms post here. Sends the message to the GCI inbox
// through Resend, with Reply-To set to the sender so a reply goes straight back to them.
const INBOX = "georgiaconstructioninsider@gmail.com";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const FORMS = ["Contact message", "Sponsorship enquiry"];

const escape = (text) =>
  String(text ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export const POST = handle(async (request) => {
  let body;
  try {
    body = await request.json();
  } catch {
    throw new HttpError(400, "Please fill in the form and try again.");
  }
  if (body._honey) return json(200, { ok: true }); // hidden field only bots fill in

  const form = FORMS.includes(body.form) ? body.form : "Contact message";
  const fields = Object.entries(body.fields || {})
    .slice(0, 20)
    .map(([label, value]) => [String(label).slice(0, 60), String(value ?? "").slice(0, 5000)])
    .filter(([, value]) => value.trim());
  if (!fields.length) throw new HttpError(400, "Please fill in the form and try again.");

  const replyTo = String(body.replyTo || "").trim();
  if (replyTo && (replyTo.length > 254 || !EMAIL.test(replyTo))) throw new HttpError(400, "Please enter a valid email address.");

  const rows = fields
    .map(([label, value]) => `<tr><td style="padding:8px 12px;border:1px solid #d4d4d4;font-weight:700;vertical-align:top;">${escape(label)}</td><td style="padding:8px 12px;border:1px solid #d4d4d4;white-space:pre-wrap;">${escape(value)}</td></tr>`)
    .join("");
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#000;"><p>New ${escape(form.toLowerCase())} from georgiaconstructioninsider.com:</p><table cellpadding="0" cellspacing="0" style="border-collapse:collapse;">${rows}</table></div>`;

  await sendEmail({ to: INBOX, subject: `GCI website: ${form}`, html, replyTo: replyTo || undefined });
  return json(200, { ok: true });
});
