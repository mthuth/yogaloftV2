import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/server.js";

const envKeys = [
  "CHATBOT_RESPONSE_MODE",
  "OPENAI_API_KEY",
  "OPENAI_MODEL",
  "AI_COMPARE_ENABLED"
];

const originalEnv = new Map(envKeys.map((key) => [key, process.env[key]]));

afterEach(() => {
  vi.unstubAllGlobals();

  for (const key of envKeys) {
    const original = originalEnv.get(key);

    if (original === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = original;
    }
  }
});

describe("AI-first chatbot mode", () => {
  it("returns the AI answer as the user-facing response when configured", async () => {
    process.env.CHATBOT_RESPONSE_MODE = "ai_first";
    process.env.OPENAI_API_KEY = "test-openai-key";
    process.env.OPENAI_MODEL = "test-model";

    const fetchMock = vi.fn(async () => new Response(JSON.stringify({
      output_text: "The Yoga Loft offers Gentle Yoga, Slow Flow, Deep Stretch, Yoga and Meditation, and Vinyasa Flow, plus Barre Strength and Total Body Conditioning for fitness and strength."
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await postChat({
      message: "What class styles does The Yoga Loft offer?",
      conversationId: "ai-first-test"
    });

    expect(response.status).toBe(200);
    expect(response.body.source).toBe("ai");
    expect(response.body.reply).toContain("Gentle Yoga");
    expect(response.body.reply).toContain("Barre Strength");
    expect(response.body.cta.map((cta: { label: string }) => cta.label)).toContain("View Class Styles");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const requestBody = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    const promptText = JSON.stringify(requestBody.input);

    expect(requestBody.model).toBe("test-model");
    expect(requestBody.temperature).toBe(0.3);
    expect(promptText).toContain("source of record");
    expect(promptText).toContain("Yoga Loft website facts");
    expect(promptText).toContain("Rules baseline answer");
    expect(promptText).toContain("Vinyasa Flow");
    expect(promptText).toContain("https://www.yogaloftohio.com/yoga-classes");
  });

  it("falls back to rules when AI-first is enabled without an OpenAI key", async () => {
    process.env.CHATBOT_RESPONSE_MODE = "ai_first";
    delete process.env.OPENAI_API_KEY;

    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const response = await postChat({
      message: "What class styles does The Yoga Loft offer?",
      conversationId: "ai-first-no-key"
    });

    expect(response.status).toBe(200);
    expect(response.body.source).toBe("rules");
    expect(response.body.reply).toContain("The Yoga Loft offers yoga, barre, and strength classes");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("keeps lead-capture guardrails on account and refund questions", async () => {
    process.env.CHATBOT_RESPONSE_MODE = "ai_first";
    process.env.OPENAI_API_KEY = "test-openai-key";

    const fetchMock = vi.fn(async () => new Response(JSON.stringify({
      output_text: "This should not be used."
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await postChat({
      message: "Can I get a refund?",
      conversationId: "ai-first-refund"
    });

    expect(response.status).toBe(200);
    expect(response.body.source).toBe("lead_capture");
    expect(response.body.reply).toContain("Refund requests need to be reviewed by the studio");
    expect(response.body.leadPrompt.interestType).toBe("Billing issue");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects AI answers that invent unapproved prices and falls back to rules", async () => {
    process.env.CHATBOT_RESPONSE_MODE = "ai_first";
    process.env.OPENAI_API_KEY = "test-openai-key";

    const fetchMock = vi.fn(async () => new Response(JSON.stringify({
      output_text: "Monthly unlimited is $99/month."
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await postChat({
      message: "What pricing options do you have?",
      conversationId: "ai-first-bad-price"
    });

    expect(response.status).toBe(200);
    expect(response.body.source).toBe("rules");
    expect(response.body.reply).toContain("$59 New Student Special");
    expect(response.body.reply).toContain("Monthly Unlimited is $119/month");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("keeps rules mode user-facing when explicitly configured", async () => {
    process.env.CHATBOT_RESPONSE_MODE = "rules";
    process.env.AI_COMPARE_ENABLED = "true";
    process.env.OPENAI_API_KEY = "test-openai-key";

    const fetchMock = vi.fn(async () => new Response(JSON.stringify({
      output_text: "Internal comparison only."
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await postChat({
      message: "What pricing options do you have?",
      conversationId: "rules-mode"
    });

    expect(response.status).toBe(200);
    expect(response.body.source).toBe("rules");
    expect(response.body.reply).toContain("$59 New Student Special");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

async function postChat(payload: Record<string, unknown>): Promise<{ status: number; body: Record<string, any> }> {
  const app = createApp();
  const server = app.listen(0);

  try {
    const address = server.address() as AddressInfo;
    return await requestJson(address.port, "/api/chatbot", payload);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
}

function requestJson(port: number, path: string, payload: Record<string, unknown>): Promise<{ status: number; body: Record<string, any> }> {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(payload);
    const request = http.request({
      hostname: "127.0.0.1",
      port,
      path,
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(body)
      }
    }, (response) => {
      let data = "";

      response.setEncoding("utf8");
      response.on("data", (chunk) => {
        data += chunk;
      });
      response.on("end", () => {
        resolve({
          status: response.statusCode || 0,
          body: JSON.parse(data)
        });
      });
    });

    request.on("error", reject);
    request.end(body);
  });
}
