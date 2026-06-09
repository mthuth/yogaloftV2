import type { DeliveryResult, LeadPayload } from "../types.js";
import { fetchWithTimeout } from "./http.js";

function formatLeadText(lead: LeadPayload): string {
  return [
    "New Yoga Loft chatbot lead",
    "",
    `Name: ${lead.name || ""}`,
    `Email: ${lead.email || ""}`,
    `Phone: ${lead.phone || ""}`,
    `Interest type: ${lead.interestType || ""}`,
    `Message: ${lead.message || ""}`,
    `Page URL: ${lead.pageUrl || ""}`,
    `Conversation ID: ${lead.conversationId || ""}`,
    `Event type: ${lead.eventType || ""}`,
    `Event date: ${lead.eventDate || ""}`,
    `Number of people: ${lead.numberOfPeople || ""}`,
    `Location preference: ${lead.locationPreference || ""}`
  ].join("\n");
}

export async function sendLeadEmail(lead: LeadPayload): Promise<DeliveryResult> {
  const mode = process.env.EMAIL_DELIVERY_MODE || "dry-run";
  const provider = process.env.EMAIL_PROVIDER || "resend";
  const to = process.env.LEAD_NOTIFICATION_EMAIL || "info@yogaloftohio.com";
  const from = process.env.EMAIL_FROM || "hello@yogaloftohio.com";

  if (mode !== "live") {
    return {
      channel: "email",
      status: "dry_run",
      message: `Dry-run email prepared for ${to}.`
    };
  }

  if (provider !== "resend") {
    return {
      channel: "email",
      status: "failed",
      message: "Email provider is not supported.",
      error: `Unsupported provider: ${provider}`
    };
  }

  if (!process.env.RESEND_API_KEY) {
    return {
      channel: "email",
      status: "failed",
      message: "Resend API key is missing.",
      error: "RESEND_API_KEY is required for live email delivery."
    };
  }

  try {
    const response = await fetchWithTimeout("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from,
        to,
        subject: `Yoga Loft chatbot lead: ${lead.interestType || "Question"}`,
        text: formatLeadText(lead)
      })
    }, "Resend email");

    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
      return {
        channel: "email",
        status: "failed",
        message: "Email delivery failed.",
        error: payload?.message || response.statusText
      };
    }

    return {
      channel: "email",
      status: "sent",
      message: "Email notification sent."
    };
  } catch (error) {
    return {
      channel: "email",
      status: "failed",
      message: "Email delivery failed.",
      error: error instanceof Error ? error.message : "Unknown error"
    };
  }
}
