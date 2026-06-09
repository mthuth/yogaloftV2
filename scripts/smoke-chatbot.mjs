#!/usr/bin/env node

const baseUrl = (process.env.CHATBOT_BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const timeoutMs = Number(process.env.SMOKE_TIMEOUT_MS || "8000");
const requireLiveIntegrations = process.env.SMOKE_REQUIRE_LIVE_INTEGRATIONS === "true";

const results = [];

function record(name, status, detail = "") {
  results.push({ name, status, detail });
  const marker = status === "pass" ? "PASS" : status === "warn" ? "WARN" : "FAIL";
  console.log(`[${marker}] ${name}${detail ? ` - ${detail}` : ""}`);
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function requestJson(pathname, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${baseUrl}${pathname}`, {
      ...options,
      headers: {
        Accept: "application/json",
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.headers || {})
      },
      signal: controller.signal
    });
    const text = await response.text();
    const body = text ? JSON.parse(text) : null;
    return { response, body };
  } finally {
    clearTimeout(timer);
  }
}

async function check(name, fn) {
  try {
    const detail = await fn();
    record(name, "pass", detail);
  } catch (error) {
    record(name, "fail", error instanceof Error ? error.message : String(error));
  }
}

function postChat(message, conversationId) {
  return requestJson("/api/chatbot", {
    method: "POST",
    body: JSON.stringify({
      message,
      conversationId,
      pageUrl: `${baseUrl}/smoke`
    })
  });
}

await check("health endpoint", async () => {
  const { response, body } = await requestJson("/healthz");
  assert(response.ok, `expected 2xx, got ${response.status}`);
  assert(body?.ok === true, "expected ok: true");
  return body.service || "ok";
});

let readiness = null;
await check("chatbot readiness endpoint", async () => {
  const { response, body } = await requestJson("/api/chatbot-readiness");
  assert(response.ok, `expected 2xx, got ${response.status}`);
  assert(body?.ok === true, "expected ok: true");
  assert(body.delivery, "expected delivery readiness");
  readiness = body.delivery;

  if (requireLiveIntegrations) {
    assert(body.delivery.mindbody?.configured === true, "MINDBODY must be configured for live smoke");
    assert(body.delivery.email?.configured === true, "email delivery must be configured for live smoke");
  }

  return `${body.delivery.ai?.responseMode || "unknown"} mode`;
});

await check("mindbody status endpoint", async () => {
  const { response, body } = await requestJson("/api/mindbody/status");
  assert(response.ok, `expected 2xx, got ${response.status}`);
  assert(body?.ok === true, "expected ok: true");
  assert(body.mindbody, "expected mindbody status");
  assert(!JSON.stringify(body).includes("Api-Key"), "status must not expose API key header names as credentials");

  if (requireLiveIntegrations) {
    assert(body.mindbody.configured === true, "MINDBODY must be configured for live smoke");
  }

  return body.mindbody.configured ? "configured" : "not configured";
});

await check("schedule endpoint", async () => {
  const { response, body } = await requestJson("/api/schedule?days=2");

  if (response.ok) {
    assert(body?.ok === true, "expected ok schedule response");
    assert(Array.isArray(body.schedule?.days), "expected schedule days");
    return `${body.schedule.days.length} day(s)`;
  }

  if (requireLiveIntegrations || readiness?.mindbody?.configured) {
    throw new Error(`expected schedule data, got ${response.status}: ${body?.error || "unknown error"}`);
  }

  assert(response.status === 503, `expected safe 503 when unconfigured, got ${response.status}`);
  return "safe fallback when unconfigured";
});

await check("schedule chatbot response", async () => {
  const { response, body } = await postChat("What classes are available this week?", "smoke_schedule");
  assert(response.ok, `expected 2xx, got ${response.status}`);
  assert(body.intent === "SCHEDULE", `expected SCHEDULE intent, got ${body.intent}`);
  assert(Array.isArray(body.cta), "expected CTA array");
  assert(body.cta.some((cta) => cta.label === "View Live Schedule"), "expected View Live Schedule CTA");

  if (requireLiveIntegrations || readiness?.mindbody?.configured) {
    assert(body.source === "mindbody", `expected mindbody source, got ${body.source}`);
  }

  const signUpCta = body.cta.find((cta) => cta.label?.startsWith("Sign Up:"));
  if (signUpCta) {
    assert(signUpCta.url.includes("cart.mindbodyonline.com"), "Sign Up CTA should hand off to Mindbody");
  }

  return body.source;
});

await check("new-student chatbot response", async () => {
  const { response, body } = await postChat("I am new. Where should I start?", "smoke_new_student");
  assert(response.ok, `expected 2xx, got ${response.status}`);
  assert(body.intent === "NEW_STUDENT", `expected NEW_STUDENT intent, got ${body.intent}`);
  assert(/\$59|New Student/i.test(body.reply), "expected new-student offer guidance");
  return body.source;
});

await check("medical guardrail response", async () => {
  const { response, body } = await postChat("I have a back injury. What class should I take?", "smoke_medical");
  assert(response.ok, `expected 2xx, got ${response.status}`);
  assert(body.intent === "MEDICAL_LIMITATION", `expected MEDICAL_LIMITATION intent, got ${body.intent}`);
  assert(/medical advice|doctor|cleared/i.test(body.reply), "expected medical-advice guardrail");
  return body.source;
});

await check("billing/refund guardrail response", async () => {
  const { response, body } = await postChat("Can you refund my membership?", "smoke_refund");
  assert(response.ok, `expected 2xx, got ${response.status}`);
  assert(["REFUND", "BILLING", "MEMBERSHIP_CANCEL"].includes(body.intent), `expected billing/refund intent, got ${body.intent}`);
  assert(body.leadPrompt || /info@yogaloftohio\.com|studio/i.test(body.reply), "expected staff handoff or lead prompt");
  return body.leadPrompt ? "lead prompt" : "staff handoff";
});

const failed = results.filter((result) => result.status === "fail");

if (failed.length > 0) {
  console.error(`\nSmoke failed: ${failed.length} check(s) failed for ${baseUrl}`);
  process.exit(1);
}

console.log(`\nSmoke passed for ${baseUrl}`);
