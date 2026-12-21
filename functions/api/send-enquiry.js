const MAX_FILES = 5;
const MAX_FILE_BYTES = 8 * 1024 * 1024;
const MAX_TOTAL_BYTES = 15 * 1024 * 1024;

const ALLOWED = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/csv",
  "text/plain",
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/acad",
  "image/vnd.dwg",
  "application/dxf",
  "image/vnd.dxf",
  "application/octet-stream"
]);

function page(title, message, ok = false) {
  const safeTitle = title.replace(/[<>&"]/g, "");
  const safeMessage = message.replace(/[<>&"]/g, "");
  const color = ok ? "#17663e" : "#9b2c2c";
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${safeTitle} | Kount Kustom</title><body style="margin:0;padding:30px;background:#f3f7fc;color:#17365c;font:16px Arial,sans-serif"><main style="max-width:650px;margin:8vh auto;background:white;padding:32px;border-radius:14px;box-shadow:0 8px 30px #082d7218"><h1 style="color:${color}">${safeTitle}</h1><p>${safeMessage}</p><p><a href="/elv-solutions.html">ELV Solutions</a> · <a href="/preventive-home.html">Preventive Security</a> · <a href="/">Home</a></p></main></body></html>`, {
    status: ok ? 200 : 400,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }
  });
}

function asBase64(bytes) {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export async function onRequestPost({ request, env }) {
  if (!env.RESEND_API_KEY || !env.MAIL_FROM || !env.MAIL_TO) {
    return page("Enquiry service not configured", "The online email service is being configured. Please contact Kount Kustom directly by WhatsApp or email.", false);
  }

  let form;
  try {
    form = await request.formData();
  } catch {
    return page("Invalid submission", "We could not read the submitted form. Please return to the contact page and try again.");
  }

  if (String(form.get("website") || "").trim()) {
    return page("Submission rejected", "Your enquiry could not be processed.");
  }
  if (!String(form.get("consent") || "")) {
    return page("Consent required", "Please confirm the contact consent checkbox before submitting.");
  }

  const name = String(form.get("name") || "").trim();
  const mobile = String(form.get("mobile") || "").trim();
  const email = String(form.get("email") || "").trim();
  const company = String(form.get("company") || "").trim();
  const property = String(form.get("property_type") || "").trim();
  const system = String(form.get("system_required") || form.get("lead_type") || "").trim();
  const location = String(form.get("location") || form.get("city") || "").trim();
  const stage = String(form.get("project_stage") || "").trim();
  const requirement = String(form.get("requirement") || "").trim();
  const source = String(form.get("form_source") || "Kount Kustom Website").trim();

  if (!name || !mobile) {
    return page("Details required", "Please provide your name and mobile number.");
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return page("Check your email address", "Please enter a valid email address or leave the field blank.");
  }
  for (const value of [name, mobile, email, company, property, system, location, stage, source, requirement]) {
    if (value.length > 5000) return page("Submission too long", "Please shorten the enquiry details and submit again.");
  }

  const uploadEntries = form.getAll("attachments[]").filter(v => v && typeof v.arrayBuffer === "function" && v.size > 0);
  if (uploadEntries.length > MAX_FILES) {
    return page("Too many attachments", "Please attach no more than five files.");
  }

  let total = 0;
  const attachments = [];
  for (const file of uploadEntries) {
    if (file.size > MAX_FILE_BYTES) {
      return page("Attachment too large", "Each attachment must be no larger than 8 MB.");
    }
    total += file.size;
    if (total > MAX_TOTAL_BYTES) {
      return page("Attachments too large", "The combined attachment size must not exceed 15 MB.");
    }
    const filename = file.name.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 120) || "attachment";
    const type = file.type || "application/octet-stream";
    if (!ALLOWED.has(type)) {
      return page("Unsupported attachment", "Please use PDF, Word, Excel, CSV, JPG, PNG, WEBP, DWG or DXF files.");
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    attachments.push({ filename, content: asBase64(bytes) });
  }

  const subjectSystem = system || "Website Enquiry";
  const text = [
    "New Kount Kustom website enquiry",
    "",
    `Name: ${name}`,
    `Mobile: ${mobile}`,
    `Email: ${email || "Not provided"}`,
    `Company / Organisation: ${company}`,
    `Property type: ${property}`,
    `System required: ${subjectSystem}`,
    `Location: ${location}`,
    `Project stage: ${stage}`,
    `Form source: ${source}`,
    "",
    "Requirement / Questions:",
    requirement || "Not provided",
    "",
    `Attachments: ${attachments.length}`
  ].join("\n");

  const payload = {
    from: env.MAIL_FROM,
    to: [env.MAIL_TO],
    subject: `Website Enquiry: ${subjectSystem} — ${name}`,
    text,
    attachments
  };
  if (email) payload.reply_to = email;

  let apiResponse;
  try {
    apiResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });
  } catch {
    return page("Enquiry not sent", "We could not connect to the email service. Please try again or contact Kount Kustom directly.");
  }

  if (!apiResponse.ok) {
    // Keep provider response and secrets out of the visitor-facing page.
    console.error("Resend email API returned status", apiResponse.status, await apiResponse.text());
    return page("Enquiry not sent", "The email service could not accept your enquiry. Please try again later or contact Kount Kustom directly.");
  }

  return page("Thank you. Your enquiry has been submitted.", "Your details and attachments have been sent to Kount Kustom. Our team will contact you using the details provided.", true);
}

export async function onRequestGet() {
  return page("Please use the enquiry form", "Open the Kount Kustom Contact or ELV Enquiry page and submit the form there.");
}
