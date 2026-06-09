import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchWithTimeout, getExternalServiceTimeoutMs } from "../src/integrations/http.js";

const originalTimeout = process.env.EXTERNAL_SERVICE_TIMEOUT_MS;

afterEach(() => {
  vi.unstubAllGlobals();

  if (originalTimeout === undefined) {
    delete process.env.EXTERNAL_SERVICE_TIMEOUT_MS;
  } else {
    process.env.EXTERNAL_SERVICE_TIMEOUT_MS = originalTimeout;
  }
});

describe("fetchWithTimeout", () => {
  it("uses the configured external service timeout", () => {
    process.env.EXTERNAL_SERVICE_TIMEOUT_MS = "25";

    expect(getExternalServiceTimeoutMs()).toBe(25);
  });

  it("converts aborted requests into labeled timeout errors", async () => {
    process.env.EXTERNAL_SERVICE_TIMEOUT_MS = "5";

    vi.stubGlobal("fetch", vi.fn((_input: string | URL, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
    })));

    await expect(fetchWithTimeout("https://example.test", {}, "OpenAI")).rejects.toThrow("OpenAI timed out after 5ms.");
  });
});
