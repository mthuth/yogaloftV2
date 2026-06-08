import { afterEach, describe, expect, it } from "vitest";
import { getDeliveryReadiness } from "../src/integrations/readiness.js";

const envKeys = [
  "CHATBOT_RESPONSE_MODE",
  "OPENAI_API_KEY",
  "OPENAI_MODEL",
  "EMAIL_DELIVERY_MODE",
  "EMAIL_PROVIDER",
  "RESEND_API_KEY",
  "GOOGLE_SHEET_ID",
  "GOOGLE_CHATBOT_INTERACTIONS_SHEET_ID",
  "GOOGLE_CHATBOT_DOC_ID",
  "GOOGLE_CLIENT_EMAIL",
  "GOOGLE_PRIVATE_KEY",
  "GOOGLE_SERVICE_ACCOUNT_JSON",
  "MINDBODY_API_KEY",
  "MINDBODY_SITE_ID",
  "MINDBODY_API_BASE_URL"
];

const originalEnv = new Map(envKeys.map((key) => [key, process.env[key]]));

afterEach(() => {
  for (const key of envKeys) {
    const original = originalEnv.get(key);

    if (original === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = original;
    }
  }
});

describe("getDeliveryReadiness", () => {
  it("reports dry-run email and missing sheets configuration", () => {
    delete process.env.EMAIL_DELIVERY_MODE;
    delete process.env.CHATBOT_RESPONSE_MODE;
    delete process.env.OPENAI_API_KEY;
    delete process.env.RESEND_API_KEY;
    delete process.env.GOOGLE_SHEET_ID;
    delete process.env.GOOGLE_CHATBOT_INTERACTIONS_SHEET_ID;
    delete process.env.GOOGLE_CHATBOT_DOC_ID;
    delete process.env.GOOGLE_CLIENT_EMAIL;
    delete process.env.GOOGLE_PRIVATE_KEY;
    delete process.env.MINDBODY_API_KEY;
    delete process.env.MINDBODY_SITE_ID;

    const readiness = getDeliveryReadiness();

    expect(readiness.ai.responseMode).toBe("ai_first");
    expect(readiness.ai.aiFirstReady).toBe(false);
    expect(readiness.email.mode).toBe("dry-run");
    expect(readiness.email.liveReady).toBe(false);
    expect(readiness.googleSheets.configured).toBe(false);
    expect(readiness.googleSheets.hasInteractionSheetId).toBe(false);
    expect(readiness.googleDocs.configured).toBe(false);
    expect(readiness.mindbody.configured).toBe(false);
    expect(readiness.warnings).toContain("Email delivery is in dry-run mode; real emails will not be sent.");
    expect(readiness.warnings).toContain("Google Sheets append is not fully configured.");
    expect(readiness.warnings).toContain("Google Sheets interaction logging is not fully configured.");
    expect(readiness.warnings).toContain("Google Docs interaction logging is not fully configured.");
    expect(readiness.warnings).toContain("AI-first mode is enabled, but OPENAI_API_KEY is not configured; chatbot replies will fall back to rules.");
    expect(readiness.warnings).toContain("MINDBODY schedule lookup is not fully configured; schedule questions will fall back to the live schedule link.");
  });

  it("reports live email and Google Sheets as configured without exposing secrets", () => {
    process.env.CHATBOT_RESPONSE_MODE = "ai_first";
    process.env.OPENAI_API_KEY = "secret_openai_key";
    process.env.EMAIL_DELIVERY_MODE = "live";
    process.env.EMAIL_PROVIDER = "resend";
    process.env.RESEND_API_KEY = "secret_resend_key";
    process.env.GOOGLE_SHEET_ID = "sheet-id";
    process.env.GOOGLE_CHATBOT_INTERACTIONS_SHEET_ID = "interaction-sheet-id";
    process.env.GOOGLE_CHATBOT_DOC_ID = "doc-id";
    process.env.GOOGLE_CLIENT_EMAIL = "service@example.com";
    process.env.GOOGLE_PRIVATE_KEY = "private-key";
    process.env.MINDBODY_API_KEY = "secret_mindbody_key";
    process.env.MINDBODY_SITE_ID = "899846";

    const readiness = getDeliveryReadiness();

    expect(readiness.ai.aiFirstReady).toBe(true);
    expect(readiness.email.liveReady).toBe(true);
    expect(readiness.googleSheets.configured).toBe(true);
    expect(readiness.googleSheets.hasInteractionSheetId).toBe(true);
    expect(readiness.googleDocs.configured).toBe(true);
    expect(readiness.mindbody.configured).toBe(true);
    expect(JSON.stringify(readiness)).not.toContain("secret_openai_key");
    expect(JSON.stringify(readiness)).not.toContain("secret_resend_key");
    expect(JSON.stringify(readiness)).not.toContain("secret_mindbody_key");
    expect(JSON.stringify(readiness)).not.toContain("private-key");
  });
});
