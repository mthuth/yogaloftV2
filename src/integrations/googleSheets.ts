import { getGoogleAccessToken, getGoogleServiceAccountConfig } from "./googleAuth.js";
import { fetchWithTimeout } from "./http.js";
import type { DeliveryResult, InteractionLogEntry, LeadPayload } from "../types.js";

const sheetsScope = "https://www.googleapis.com/auth/spreadsheets";

function leadToRow(lead: LeadPayload): string[] {
  return [
    new Date().toISOString(),
    lead.name || "",
    lead.email || "",
    lead.phone || "",
    lead.interestType || "",
    lead.message || "",
    lead.pageUrl || "",
    lead.conversationId || "",
    lead.source || "website_chatbot",
    lead.eventType || "",
    lead.eventDate || "",
    String(lead.numberOfPeople || ""),
    lead.locationPreference || ""
  ];
}

export function interactionToRow(entry: InteractionLogEntry): string[] {
  return [
    entry.interaction_id,
    entry.created_at,
    entry.conversation_id || "",
    entry.page_url || "",
    entry.user_message,
    entry.detected_intent,
    String(entry.confidence),
    entry.matched_rule_id || "",
    entry.rule_response || "",
    entry.ai_response || "",
    entry.final_response,
    entry.response_source,
    entry.cta_labels.join(", "),
    entry.cta_urls.join(", "),
    entry.lead_triggered ? "yes" : "no",
    entry.lead_type || "",
    entry.user_clicked_cta || "",
    entry.reviewer_status,
    entry.reviewer_notes,
    entry.error || ""
  ];
}

async function appendRowToGoogleSheets(options: {
  spreadsheetId: string;
  range: string;
  values: string[];
  successMessage: string;
  skippedMessage: string;
  failedMessage: string;
}): Promise<DeliveryResult> {
  const config = getGoogleServiceAccountConfig();

  if (!options.spreadsheetId || !config) {
    return {
      channel: "google_sheets",
      status: "skipped",
      message: options.skippedMessage
    };
  }

  try {
    const accessToken = await getGoogleAccessToken(config, [sheetsScope]);
    const url = new URL(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(options.spreadsheetId)}/values/${encodeURIComponent(options.range)}:append`);
    url.searchParams.set("valueInputOption", "USER_ENTERED");
    url.searchParams.set("insertDataOption", "INSERT_ROWS");

    const response = await fetchWithTimeout(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        values: [options.values]
      })
    }, "Google Sheets");

    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
      return {
        channel: "google_sheets",
        status: "failed",
        message: options.failedMessage,
        error: payload?.error?.message || response.statusText
      };
    }

    return {
      channel: "google_sheets",
      status: "sent",
      message: options.successMessage
    };
  } catch (error) {
    return {
      channel: "google_sheets",
      status: "failed",
      message: options.failedMessage,
      error: error instanceof Error ? error.message : "Unknown error"
    };
  }
}

export async function appendLeadToGoogleSheets(lead: LeadPayload): Promise<DeliveryResult> {
  const sheetId = process.env.GOOGLE_SHEET_ID;
  const range = process.env.GOOGLE_SHEET_RANGE || "Leads!A:Z";

  return appendRowToGoogleSheets({
    spreadsheetId: sheetId || "",
    range,
    values: leadToRow(lead),
    successMessage: "Lead appended to Google Sheets.",
    skippedMessage: "Google Sheets append skipped because sheet configuration is missing.",
    failedMessage: "Google Sheets append failed."
  });
}

export async function appendInteractionToGoogleSheets(entry: InteractionLogEntry): Promise<DeliveryResult> {
  const sheetId = process.env.GOOGLE_CHATBOT_INTERACTIONS_SHEET_ID || process.env.GOOGLE_SHEET_ID;
  const range = process.env.GOOGLE_CHATBOT_INTERACTIONS_SHEET_RANGE || "'Chatbot Interactions'!A:Z";

  return appendRowToGoogleSheets({
    spreadsheetId: sheetId || "",
    range,
    values: interactionToRow(entry),
    successMessage: "Interaction appended to Google Sheets.",
    skippedMessage: "Google Sheets interaction append skipped because sheet configuration is missing.",
    failedMessage: "Google Sheets interaction append failed."
  });
}
