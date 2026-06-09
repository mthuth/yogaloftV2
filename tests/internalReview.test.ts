import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { appendJsonl } from "../src/logging/interactionLogger.js";
import { createApp } from "../src/server.js";
import type { InteractionLogEntry } from "../src/types.js";

const envKeys = [
  "REVIEW_ADMIN_ENABLED",
  "REVIEW_ADMIN_USERNAME",
  "REVIEW_ADMIN_PASSWORD"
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

describe("internal review routes", () => {
  it("returns 404 when the review surface is disabled", async () => {
    process.env.REVIEW_ADMIN_ENABLED = "false";

    const response = await requestText("/internal/review");

    expect(response.status).toBe(404);
  });

  it("requires Basic Auth when enabled", async () => {
    configureReviewAuth();

    const response = await requestText("/api/internal/review/interactions");

    expect(response.status).toBe(401);
    expect(response.headers.get("www-authenticate")).toContain("Basic");
  });

  it("lists recent interaction logs for authenticated reviewers", async () => {
    configureReviewAuth();
    const interaction = sampleInteraction("int_review_list");
    await appendJsonl("chatbot-interactions.jsonl", interaction);

    const response = await requestJson("/api/internal/review/interactions?limit=200", {
      headers: {
        Authorization: authHeader()
      }
    });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.interactions.some((item: InteractionLogEntry) => item.interaction_id === interaction.interaction_id)).toBe(true);
  });

  it("appends reviewer status updates to the review log", async () => {
    configureReviewAuth();
    const interaction = sampleInteraction("int_review_patch");
    await appendJsonl("chatbot-interactions.jsonl", interaction);

    const patch = await requestJson(`/api/internal/review/interactions/${interaction.interaction_id}`, {
      method: "PATCH",
      headers: {
        Authorization: authHeader(),
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        reviewerStatus: "needs_new_rule",
        reviewerNotes: "Add a better answer for this question."
      })
    });

    expect(patch.status).toBe(200);
    expect(patch.body.success).toBe(true);
    expect(patch.body.review.reviewer_status).toBe("needs_new_rule");

    const list = await requestJson("/api/internal/review/interactions?status=needs_new_rule&limit=200", {
      headers: {
        Authorization: authHeader()
      }
    });

    const updated = list.body.interactions.find((item: InteractionLogEntry) => item.interaction_id === interaction.interaction_id);
    expect(updated.reviewer_status).toBe("needs_new_rule");
    expect(updated.reviewer_notes).toBe("Add a better answer for this question.");
  });
});

function configureReviewAuth(): void {
  process.env.REVIEW_ADMIN_ENABLED = "true";
  process.env.REVIEW_ADMIN_USERNAME = "reviewer";
  process.env.REVIEW_ADMIN_PASSWORD = "secret";
}

function authHeader(): string {
  return `Basic ${Buffer.from("reviewer:secret").toString("base64")}`;
}

function sampleInteraction(id: string): InteractionLogEntry {
  return {
    interaction_id: `${id}_${Date.now().toString(36)}`,
    created_at: new Date().toISOString(),
    conversation_id: "conv_review",
    page_url: "https://www.yogaloftohio.com/",
    user_message: "Do you have beginner classes?",
    detected_intent: "CLASS_RECOMMENDATION",
    confidence: 0.9,
    matched_rule_id: "class_recommendation",
    rule_response: "Try Gentle Yoga.",
    ai_response: null,
    final_response: "Try Gentle Yoga.",
    response_source: "rules",
    cta_labels: ["View Live Schedule"],
    cta_urls: ["https://www.yogaloftohio.com/schedule"],
    lead_triggered: false,
    lead_type: null,
    user_clicked_cta: null,
    reviewer_status: "unreviewed",
    reviewer_notes: ""
  };
}

async function requestText(pathname: string, options: RequestInit = {}): Promise<Response> {
  const url = await createServerUrl(pathname);

  try {
    return await fetch(url.href, options);
  } finally {
    await closeServer(url.server);
  }
}

async function requestJson(pathname: string, options: RequestInit = {}): Promise<{ status: number; headers: Headers; body: any }> {
  const response = await requestText(pathname, options);
  return {
    status: response.status,
    headers: response.headers,
    body: await response.json()
  };
}

async function createServerUrl(pathname: string): Promise<URL & { server: http.Server }> {
  const app = createApp();
  const server = http.createServer(app);

  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });

  const address = server.address() as AddressInfo;
  const url = new URL(`http://127.0.0.1:${address.port}${pathname}`) as URL & { server: http.Server };
  url.server = server;
  return url;
}

async function closeServer(server: http.Server): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });
}
