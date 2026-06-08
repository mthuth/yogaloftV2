import { getGoogleAccessToken, getGoogleServiceAccountConfig } from "./googleAuth.js";
import type { DeliveryResult, LeadPayload } from "../types.js";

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

export async function appendLeadToGoogleSheets(lead: LeadPayload): Promise<DeliveryResult> {
  const sheetId = process.env.GOOGLE_SHEET_ID;
  const range = process.env.GOOGLE_SHEET_RANGE || "Leads!A:Z";
  const config = getGoogleServiceAccountConfig();

  if (!sheetId || !config) {
    return {
      channel: "google_sheets",
      status: "skipped",
      message: "Google Sheets append skipped because sheet configuration is missing."
    };
  }

  try {
    const accessToken = await getGoogleAccessToken(config, [sheetsScope]);
    const url = new URL(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${encodeURIComponent(range)}:append`);
    url.searchParams.set("valueInputOption", "USER_ENTERED");
    url.searchParams.set("insertDataOption", "INSERT_ROWS");

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        values: [leadToRow(lead)]
      })
    });

    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
      return {
        channel: "google_sheets",
        status: "failed",
        message: "Google Sheets append failed.",
        error: payload?.error?.message || response.statusText
      };
    }

    return {
      channel: "google_sheets",
      status: "sent",
      message: "Lead appended to Google Sheets."
    };
  } catch (error) {
    return {
      channel: "google_sheets",
      status: "failed",
      message: "Google Sheets append failed.",
      error: error instanceof Error ? error.message : "Unknown error"
    };
  }
}
