import { afterEach, describe, expect, it } from "vitest";
import { buildChatbotReply } from "../src/chatbot/chatService.js";

const originalMode = process.env.CHATBOT_RESPONSE_MODE;
const originalOpenAiKey = process.env.OPENAI_API_KEY;
const originalMindbodyKey = process.env.MINDBODY_API_KEY;
const originalMindbodySite = process.env.MINDBODY_SITE_ID;

afterEach(() => {
  restore("CHATBOT_RESPONSE_MODE", originalMode);
  restore("OPENAI_API_KEY", originalOpenAiKey);
  restore("MINDBODY_API_KEY", originalMindbodyKey);
  restore("MINDBODY_SITE_ID", originalMindbodySite);
});

describe("buildChatbotReply", () => {
  it("builds the same public response shape outside the Express route", async () => {
    process.env.CHATBOT_RESPONSE_MODE = "rules";
    delete process.env.OPENAI_API_KEY;
    delete process.env.MINDBODY_API_KEY;
    delete process.env.MINDBODY_SITE_ID;

    const response = await buildChatbotReply({
      message: "I am new. Where should I start?",
      conversationId: "service_test",
      pageUrl: "https://www.yogaloftohio.com/",
      history: []
    });

    expect(response.intent).toBe("NEW_STUDENT");
    expect(response.reply).toContain("$59 New Student Special");
    expect(response.cta.length).toBeGreaterThan(0);
    expect("matchedRuleId" in response).toBe(false);
  });
});

function restore(key: string, value: string | undefined): void {
  if (value === undefined) {
    delete process.env[key];
    return;
  }

  process.env[key] = value;
}
