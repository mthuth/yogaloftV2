import { validateLeadPayload } from "../chatbot/leads.js";
import { sendLeadEmail } from "../integrations/email.js";
import { appendLeadToGoogleSheets } from "../integrations/googleSheets.js";
import { logLead } from "../logging/interactionLogger.js";
import type { DeliveryResult, LeadPayload } from "../types.js";

export interface LeadSubmissionResult {
  ok: boolean;
  status: number;
  body: {
    success: boolean;
    message: string;
    errors?: string[];
    deliveries?: DeliveryResult[];
  };
}

export interface LeadSubmissionDeps {
  email?: (lead: LeadPayload) => Promise<DeliveryResult>;
  sheets?: (lead: LeadPayload) => Promise<DeliveryResult>;
}

function isUsableDelivery(result: DeliveryResult): boolean {
  return result.status === "sent" || result.status === "dry_run" || result.status === "skipped";
}

export async function submitLead(payload: LeadPayload, deps: LeadSubmissionDeps = {}): Promise<LeadSubmissionResult> {
  const validation = validateLeadPayload(payload);

  if (!validation.valid || !validation.normalized) {
    return {
      ok: false,
      status: 400,
      body: {
        success: false,
        message: "Lead validation failed.",
        errors: validation.errors
      }
    };
  }

  const email = deps.email || sendLeadEmail;
  const sheets = deps.sheets || appendLeadToGoogleSheets;

  const deliveries = await Promise.all([
    email(validation.normalized),
    sheets(validation.normalized)
  ]);

  await logLead({
    conversation_id: validation.normalized.conversationId || null,
    interest_type: validation.normalized.interestType,
    email_delivery: deliveries[0],
    google_sheets_delivery: deliveries[1]
  }).catch(() => undefined);

  if (!deliveries.some(isUsableDelivery)) {
    return {
      ok: false,
      status: 502,
      body: {
        success: false,
        message: "We could not submit this lead right now. Please email info@yogaloftohio.com.",
        deliveries
      }
    };
  }

  return {
    ok: true,
    status: 200,
    body: {
      success: true,
      message: "Thanks. We will send this to the studio and follow up.",
      deliveries
    }
  };
}

