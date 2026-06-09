import { getGoogleAccessToken, getGoogleServiceAccountConfig } from "./googleAuth.js";
import { fetchWithTimeout } from "./http.js";
import type { DeliveryResult, InteractionLogEntry } from "../types.js";

const docsScope = "https://www.googleapis.com/auth/documents";

interface GoogleDocContentItem {
  endIndex?: number;
}

interface GoogleDocPayload {
  body?: {
    content?: GoogleDocContentItem[];
  };
}

function formatList(values: string[]): string {
  return values.length ? values.join(", ") : "None";
}

export function formatInteractionForGoogleDoc(entry: InteractionLogEntry): string {
  const error = entry.error ? `\nError: ${entry.error}` : "";

  return [
    `Interaction ${entry.interaction_id}`,
    `Created: ${entry.created_at}`,
    `Conversation: ${entry.conversation_id || "None"}`,
    `Page: ${entry.page_url || "None"}`,
    `Intent: ${entry.detected_intent} (${entry.confidence.toFixed(2)})`,
    `Matched rule: ${entry.matched_rule_id || "None"}`,
    `Response source: ${entry.response_source}`,
    `Lead triggered: ${entry.lead_triggered ? "Yes" : "No"}${entry.lead_type ? ` (${entry.lead_type})` : ""}`,
    `CTA labels: ${formatList(entry.cta_labels)}`,
    `CTA urls: ${formatList(entry.cta_urls)}`,
    `Reviewer status: ${entry.reviewer_status}`,
    `Reviewer notes: ${entry.reviewer_notes || ""}`,
    `User: ${entry.user_message}`,
    `Final response: ${entry.final_response}`,
    `Rule response: ${entry.rule_response || "None"}`,
    `AI response: ${entry.ai_response || "None"}${error}`,
    "----",
    ""
  ].join("\n");
}

function getDocumentEndIndex(payload: GoogleDocPayload): number {
  const content = payload.body?.content || [];
  const last = content.at(-1);

  if (typeof last?.endIndex === "number" && last.endIndex > 1) {
    return last.endIndex;
  }

  return 1;
}

export async function appendInteractionToGoogleDoc(entry: InteractionLogEntry): Promise<DeliveryResult> {
  const documentId = process.env.GOOGLE_CHATBOT_DOC_ID;
  const config = getGoogleServiceAccountConfig();

  if (!documentId || !config) {
    return {
      channel: "google_docs",
      status: "skipped",
      message: "Google Docs interaction append skipped because document configuration is missing."
    };
  }

  try {
    const accessToken = await getGoogleAccessToken(config, [docsScope]);
    const documentUrl = `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}`;
    const documentResponse = await fetchWithTimeout(documentUrl, {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    }, "Google Docs");
    const documentPayload = await documentResponse.json().catch(() => ({}));

    if (!documentResponse.ok) {
      return {
        channel: "google_docs",
        status: "failed",
        message: "Google Docs interaction append failed.",
        error: documentPayload?.error?.message || documentResponse.statusText
      };
    }

    const endIndex = getDocumentEndIndex(documentPayload as GoogleDocPayload);
    const insertText = `${endIndex > 1 ? "\n" : ""}${formatInteractionForGoogleDoc(entry)}`;
    const appendResponse = await fetchWithTimeout(`${documentUrl}:batchUpdate`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        requests: [
          {
            insertText: {
              location: {
                index: Math.max(1, endIndex - 1)
              },
              text: insertText
            }
          }
        ]
      })
    }, "Google Docs");
    const appendPayload = await appendResponse.json().catch(() => ({}));

    if (!appendResponse.ok) {
      return {
        channel: "google_docs",
        status: "failed",
        message: "Google Docs interaction append failed.",
        error: appendPayload?.error?.message || appendResponse.statusText
      };
    }

    return {
      channel: "google_docs",
      status: "sent",
      message: "Interaction appended to Google Doc."
    };
  } catch (error) {
    return {
      channel: "google_docs",
      status: "failed",
      message: "Google Docs interaction append failed.",
      error: error instanceof Error ? error.message : "Unknown error"
    };
  }
}
