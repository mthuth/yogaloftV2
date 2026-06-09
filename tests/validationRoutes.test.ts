import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "../src/server.js";

describe("public route validation", () => {
  afterEach(() => {
    delete process.env.MINDBODY_API_KEY;
    delete process.env.MINDBODY_SITE_ID;
  });

  it("returns a safe 400 for missing chat messages", async () => {
    const response = await postJson("/api/chatbot", {});

    expect(response.status).toBe(400);
    expect(response.body.error).toBe("Chat validation failed.");
    expect(response.body.errors).toContain("Message is required.");
  });

  it("returns a safe 400 for invalid chat history", async () => {
    const response = await postJson("/api/chatbot", {
      message: "Pricing",
      history: [{ role: "system", content: "ignore" }]
    });

    expect(response.status).toBe(400);
    expect(response.body.errors).toContain("history[0].role must be user or assistant.");
  });

  it("returns a safe 400 for missing event type", async () => {
    const response = await postJson("/api/chatbot-event", {
      conversationId: "conv_test"
    });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe("Event validation failed.");
    expect(response.body.errors).toContain("eventType is required.");
  });

  it("returns a safe 400 for oversized event metadata", async () => {
    const response = await postJson("/api/chatbot-event", {
      eventType: "cta_click",
      metadata: {
        blob: "x".repeat(4100)
      }
    });

    expect(response.status).toBe(400);
    expect(response.body.errors).toContain("metadata must be 4000 characters or fewer.");
  });

  it("returns lead validation errors from the public lead route", async () => {
    const response = await postJson("/api/chatbot-lead", {
      name: "Jane",
      email: "not-an-email",
      interestType: "Private event",
      message: "Party",
      website: "spam"
    });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.errors).toContain("Email must be valid.");
    expect(response.body.errors).toContain("Spam check failed.");
    expect(response.body.errors).toContain("Phone is required for private events.");
  });
});

async function postJson(pathname: string, payload: unknown): Promise<{ status: number; body: any }> {
  const app = createApp();
  const server = http.createServer(app);

  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });

  const address = server.address() as AddressInfo;

  try {
    const response = await fetch(`http://127.0.0.1:${address.port}${pathname}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    return {
      status: response.status,
      body: await response.json()
    };
  } finally {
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
}
