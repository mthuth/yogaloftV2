import { getChatbotResponseMode } from "../chatbot/aiCompare.js";
import { getGoogleServiceAccountConfig } from "./googleAuth.js";
import { getMindbodyStatus, type MindbodyStatus } from "./mindbody.js";

export interface DeliveryReadiness {
  ai: {
    responseMode: string;
    model: string;
    hasOpenAiKey: boolean;
    aiFirstReady: boolean;
  };
  email: {
    mode: string;
    provider: string;
    configured: boolean;
    liveReady: boolean;
  };
  googleSheets: {
    configured: boolean;
    hasSheetId: boolean;
    hasInteractionSheetId: boolean;
    hasCredentials: boolean;
  };
  googleDocs: {
    configured: boolean;
    hasDocumentId: boolean;
    hasCredentials: boolean;
  };
  mindbody: MindbodyStatus;
  warnings: string[];
}

function hasGoogleCredentials(): boolean {
  return Boolean(getGoogleServiceAccountConfig());
}

export function getDeliveryReadiness(): DeliveryReadiness {
  const responseMode = getChatbotResponseMode();
  const hasOpenAiKey = Boolean(process.env.OPENAI_API_KEY);
  const model = process.env.OPENAI_MODEL || "gpt-4.1-mini";
  const emailMode = process.env.EMAIL_DELIVERY_MODE || "dry-run";
  const emailProvider = process.env.EMAIL_PROVIDER || "resend";
  const hasResendApiKey = Boolean(process.env.RESEND_API_KEY);
  const emailLiveReady = emailMode === "live" && emailProvider === "resend" && hasResendApiKey;
  const hasSheetId = Boolean(process.env.GOOGLE_SHEET_ID);
  const hasInteractionSheetId = Boolean(process.env.GOOGLE_CHATBOT_INTERACTIONS_SHEET_ID || process.env.GOOGLE_SHEET_ID);
  const hasGoogleDocId = Boolean(process.env.GOOGLE_CHATBOT_DOC_ID);
  const sheetsHaveCredentials = hasGoogleCredentials();
  const docsHaveCredentials = hasGoogleCredentials();
  const mindbody = getMindbodyStatus();
  const warnings: string[] = [];

  if (emailMode !== "live") {
    warnings.push("Email delivery is in dry-run mode; real emails will not be sent.");
  }

  if (emailMode === "live" && emailProvider === "resend" && !hasResendApiKey) {
    warnings.push("RESEND_API_KEY is required for live Resend email delivery.");
  }

  if (!hasSheetId || !sheetsHaveCredentials) {
    warnings.push("Google Sheets append is not fully configured.");
  }

  if (!hasInteractionSheetId || !sheetsHaveCredentials) {
    warnings.push("Google Sheets interaction logging is not fully configured.");
  }

  if (!hasGoogleDocId || !docsHaveCredentials) {
    warnings.push("Google Docs interaction logging is not fully configured.");
  }

  if (responseMode === "ai_first" && !hasOpenAiKey) {
    warnings.push("AI-first mode is enabled, but OPENAI_API_KEY is not configured; chatbot replies will fall back to rules.");
  }

  if (!mindbody.configured) {
    warnings.push("MINDBODY schedule lookup is not fully configured; schedule questions will fall back to the live schedule link.");
  }

  return {
    ai: {
      responseMode,
      model,
      hasOpenAiKey,
      aiFirstReady: responseMode === "ai_first" && hasOpenAiKey
    },
    email: {
      mode: emailMode,
      provider: emailProvider,
      configured: emailMode !== "live" || emailLiveReady,
      liveReady: emailLiveReady
    },
    googleSheets: {
      configured: hasSheetId && sheetsHaveCredentials,
      hasSheetId,
      hasInteractionSheetId,
      hasCredentials: sheetsHaveCredentials
    },
    googleDocs: {
      configured: hasGoogleDocId && docsHaveCredentials,
      hasDocumentId: hasGoogleDocId,
      hasCredentials: docsHaveCredentials
    },
    mindbody,
    warnings
  };
}
