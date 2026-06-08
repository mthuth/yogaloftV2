import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/server.js";
import { clearMindbodyScheduleCache } from "../src/integrations/mindbody.js";

const envKeys = [
  "CHATBOT_RESPONSE_MODE",
  "OPENAI_API_KEY",
  "MINDBODY_API_KEY",
  "MINDBODY_SITE_ID",
  "MINDBODY_API_BASE_URL",
  "MINDBODY_SCHEDULE_CACHE_TTL_SECONDS",
  "MINDBODY_SCHEDULE_MAX_RESULTS",
  "SCHEDULE_BOOK_URL"
];

const originalEnv = new Map(envKeys.map((key) => [key, process.env[key]]));

afterEach(() => {
  vi.unstubAllGlobals();
  clearMindbodyScheduleCache();

  for (const key of envKeys) {
    const original = originalEnv.get(key);

    if (original === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = original;
    }
  }
});

describe("MINDBODY schedule routes", () => {
  it("returns live MINDBODY schedule answers from /api/chatbot", async () => {
    configureMindbodyEnv();
    process.env.CHATBOT_RESPONSE_MODE = "ai_first";
    process.env.OPENAI_API_KEY = "test-openai-key";

    const fetchMock = vi.fn(async () => new Response(JSON.stringify({
      Classes: [sampleMindbodyClass()]
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await postJson("/api/chatbot", {
      message: "What barre classes are available this week?",
      conversationId: "schedule-route-1"
    });

    expect(response.status).toBe(200);
    expect(response.body.source).toBe("mindbody");
    expect(response.body.intent).toBe("SCHEDULE");
    expect(response.body.reply).toContain("Barre Strength");
    expect(response.body.reply).toContain("Terri Ward");
    expect(response.body.reply).toContain("17 spots open");
    expect(response.body.cta[0].label).toBe("View Live Schedule");
    expect(response.body.cta[1].label).toBe("Sign Up: Tue 5:45 PM Barre Strength");
    expect(response.body.cta[1].url).toContain("https://cart.mindbodyonline.com/sites/26017/cart/add_booking?");
    expect(response.body.cta[1].url).toContain("item%5Bmbo_id%5D=35565");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("falls back to the safe schedule link when MINDBODY fails", async () => {
    configureMindbodyEnv();
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({
      Error: { Message: "MINDBODY unavailable" }
    }), { status: 503 })));

    const response = await postJson("/api/chatbot", {
      message: "What classes are tonight?",
      conversationId: "schedule-route-fallback"
    });

    expect(response.status).toBe(200);
    expect(response.body.source).toBe("rules");
    expect(response.body.reply).toContain("I could not load live MINDBODY schedule data right now");
    expect(response.body.cta[0].url).toBe("https://www.yogaloftohio.com/schedule");
  });

  it("exposes non-secret MINDBODY status", async () => {
    configureMindbodyEnv();

    const response = await getJson("/api/mindbody/status");

    expect(response.status).toBe(200);
    expect(response.body.mindbody.configured).toBe(true);
    expect(response.body.mindbody.hasApiKey).toBe(true);
    expect(response.body.mindbody.hasSiteId).toBe(true);
    expect(response.body.mindbody.apiBaseUrl).toBe("https://example.mindbody.test/public/v6");
    expect(JSON.stringify(response.body)).not.toContain("secret-mindbody-key");
    expect(JSON.stringify(response.body)).not.toContain("899846");
  });

  it("returns a normalized weekly schedule for /api/schedule", async () => {
    configureMindbodyEnv();
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({
      Classes: [sampleMindbodyClass()]
    }), { status: 200 })));

    const response = await getJson("/api/schedule?start=2026-06-09&days=7");

    expect(response.status).toBe(200);
    expect(response.body.ok).toBe(true);
    expect(response.body.schedule.startDate).toBe("2026-06-09");
    expect(response.body.schedule.days).toHaveLength(7);
    expect(response.body.schedule.days[0].classes[0].className).toBe("Barre Strength");
    expect(response.body.schedule.days[0].classes[0].spotsOpen).toBe(17);
    expect(response.body.schedule.days[0].classes[0].action.kind).toBe("book");
    expect(JSON.stringify(response.body)).not.toContain("private@example.com");
  });
});

function configureMindbodyEnv(): void {
  process.env.MINDBODY_API_KEY = "secret-mindbody-key";
  process.env.MINDBODY_SITE_ID = "899846";
  process.env.MINDBODY_API_BASE_URL = "https://example.mindbody.test/public/v6";
  process.env.MINDBODY_SCHEDULE_CACHE_TTL_SECONDS = "60";
  process.env.MINDBODY_SCHEDULE_MAX_RESULTS = "8";
}

function sampleMindbodyClass(overrides: Record<string, any> = {}): Record<string, any> {
  return {
    Id: 35565,
    IsCanceled: false,
    IsAvailable: true,
    BookingStatus: "BookAndPayLater",
    StartDateTime: "2026-06-09T17:45:00",
    EndDateTime: "2026-06-09T18:45:00",
    WebCapacity: 20,
    WebBooked: 3,
    Location: {
      Id: 1,
      Name: "The Yoga Loft"
    },
    ClassDescription: {
      Name: "Barre Strength ",
      Description: "<div>Barre Strength is a high energy class.</div>",
      SessionType: {
        Name: "Barre"
      },
      Category: "Barre"
    },
    Staff: {
      Name: "Terri Ward",
      Email: "private@example.com"
    },
    ...overrides
  };
}

async function postJson(path: string, payload: Record<string, unknown>): Promise<{ status: number; body: Record<string, any> }> {
  return requestJson("POST", path, payload);
}

async function getJson(path: string): Promise<{ status: number; body: Record<string, any> }> {
  return requestJson("GET", path);
}

function requestJson(method: "GET" | "POST", path: string, payload?: Record<string, unknown>): Promise<{ status: number; body: Record<string, any> }> {
  const app = createApp();
  const server = app.listen(0);

  return new Promise((resolve, reject) => {
    const address = server.address() as AddressInfo;
    const body = payload ? JSON.stringify(payload) : "";
    const request = http.request({
      hostname: "127.0.0.1",
      port: address.port,
      path,
      method,
      headers: payload ? {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(body)
      } : undefined
    }, (response) => {
      let data = "";

      response.setEncoding("utf8");
      response.on("data", (chunk) => {
        data += chunk;
      });
      response.on("end", () => {
        server.close((error) => {
          if (error) {
            reject(error);
            return;
          }

          resolve({
            status: response.statusCode || 0,
            body: JSON.parse(data)
          });
        });
      });
    });

    request.on("error", (error) => {
      server.close(() => reject(error));
    });
    request.end(body);
  });
}
