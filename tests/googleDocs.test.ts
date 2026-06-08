import { generateKeyPairSync } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { appendInteractionToGoogleDoc, formatInteractionForGoogleDoc } from "../src/integrations/googleDocs.js";
import type { InteractionLogEntry } from "../src/types.js";

const envKeys = [
  "GOOGLE_CHATBOT_DOC_ID",
  "GOOGLE_CLIENT_EMAIL",
  "GOOGLE_PRIVATE_KEY",
  "GOOGLE_SERVICE_ACCOUNT_JSON"
];

const originalEnv = new Map(envKeys.map((key) => [key, process.env[key]]));
const originalFetch = globalThis.fetch;

const sampleEntry: InteractionLogEntry = {
  interaction_id: "int_test",
  created_at: "2026-06-07T12:00:00.000Z",
  conversation_id: "conv_test",
  page_url: "https://www.yogaloftohio.com/",
  user_message: "I am new. Where should I start?",
  detected_intent: "NEW_STUDENT",
  confidence: 0.95,
  matched_rule_id: "new_student_start",
  rule_response: "Try a beginner-friendly class.",
  ai_response: null,
  final_response: "Welcome! Gentle Yoga is a good place to start.",
  response_source: "rules",
  cta_labels: ["View New Student Special"],
  cta_urls: ["https://www.yogaloftohio.com/pricing"],
  lead_triggered: false,
  lead_type: null,
  user_clicked_cta: null,
  reviewer_status: "unreviewed",
  reviewer_notes: ""
};

afterEach(() => {
  for (const key of envKeys) {
    const original = originalEnv.get(key);

    if (original === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = original;
    }
  }

  globalThis.fetch = originalFetch;
  vi.restoreAllMocks();
});

describe("formatInteractionForGoogleDoc", () => {
  it("formats the review fields owners need", () => {
    const text = formatInteractionForGoogleDoc(sampleEntry);

    expect(text).toContain("Interaction int_test");
    expect(text).toContain("Intent: NEW_STUDENT (0.95)");
    expect(text).toContain("User: I am new. Where should I start?");
    expect(text).toContain("Final response: Welcome! Gentle Yoga is a good place to start.");
    expect(text).toContain("Reviewer status: unreviewed");
  });
});

describe("appendInteractionToGoogleDoc", () => {
  it("skips when document configuration is missing", async () => {
    delete process.env.GOOGLE_CHATBOT_DOC_ID;
    delete process.env.GOOGLE_CLIENT_EMAIL;
    delete process.env.GOOGLE_PRIVATE_KEY;
    delete process.env.GOOGLE_SERVICE_ACCOUNT_JSON;

    const result = await appendInteractionToGoogleDoc(sampleEntry);

    expect(result.status).toBe("skipped");
    expect(result.channel).toBe("google_docs");
  });

  it("appends text at the end of the configured document", async () => {
    const { privateKey } = generateKeyPairSync("rsa", {
      modulusLength: 2048,
      privateKeyEncoding: {
        type: "pkcs8",
        format: "pem"
      },
      publicKeyEncoding: {
        type: "spki",
        format: "pem"
      }
    });
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);

      if (url === "https://oauth2.googleapis.com/token") {
        return Response.json({ access_token: "token" });
      }

      if (url === "https://docs.googleapis.com/v1/documents/doc-id") {
        return Response.json({
          body: {
            content: [
              {
                endIndex: 1
              },
              {
                endIndex: 12
              }
            ]
          }
        });
      }

      if (url === "https://docs.googleapis.com/v1/documents/doc-id:batchUpdate") {
        return Response.json({ replies: [{}] });
      }

      return new Response("not found", { status: 404 });
    });

    process.env.GOOGLE_CHATBOT_DOC_ID = "doc-id";
    process.env.GOOGLE_CLIENT_EMAIL = "service@example.com";
    process.env.GOOGLE_PRIVATE_KEY = privateKey;
    globalThis.fetch = fetchMock as typeof fetch;

    const result = await appendInteractionToGoogleDoc(sampleEntry);

    expect(result.status).toBe("sent");
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[2]?.[1]).toMatchObject({
      method: "POST"
    });
    expect(JSON.parse(String(fetchMock.mock.calls[2]?.[1]?.body))).toMatchObject({
      requests: [
        {
          insertText: {
            location: {
              index: 11
            }
          }
        }
      ]
    });
  });
});
