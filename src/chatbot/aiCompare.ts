import { knowledge } from "../data/knowledge.js";
import { fetchWithTimeout } from "../integrations/http.js";
import type { ChatIntent, ChatRequest, ChatResponse } from "../types.js";

export type ChatbotResponseMode = "rules" | "ai_first";

export interface AiFirstInput {
  request: ChatRequest;
  ruleResponse: ChatResponse & { matchedRuleId?: string };
  matchedKeywords: string[];
}

export interface AiFirstResult {
  status: "answered" | "skipped" | "failed" | "rejected";
  reply: string | null;
  error?: string;
}

const aiBlockedIntents = new Set<ChatIntent>([
  "SCHEDULE",
  "PRIVATE_EVENT",
  "REFUND",
  "BILLING",
  "MEMBERSHIP_CANCEL",
  "MEMBERSHIP_FREEZE",
  "ACCOUNT_LOGIN",
  "LOST_ITEM",
  "MEDICAL_LIMITATION",
  "UNKNOWN"
]);

const allowedMoneyValues = new Set([
  "$15",
  "$20",
  "$23",
  "$25",
  "$59",
  "$79",
  "$100",
  "$112.50",
  "$115",
  "$119",
  "$149",
  "$200",
  "$300",
  "$675",
  "$1200"
]);

export function getChatbotResponseMode(): ChatbotResponseMode {
  return process.env.CHATBOT_RESPONSE_MODE === "rules" ? "rules" : "ai_first";
}

export function canUseAiFirst(ruleResponse: ChatResponse): boolean {
  return ruleResponse.source === "rules" && !aiBlockedIntents.has(ruleResponse.intent);
}

export async function generateAiFirstAnswer(input: AiFirstInput): Promise<AiFirstResult> {
  if (getChatbotResponseMode() !== "ai_first") {
    return {
      status: "skipped",
      reply: null
    };
  }

  if (!canUseAiFirst(input.ruleResponse)) {
    return {
      status: "skipped",
      reply: null
    };
  }

  if (!process.env.OPENAI_API_KEY) {
    return {
      status: "skipped",
      reply: null,
      error: "AI-first skipped: OPENAI_API_KEY is not configured."
    };
  }

  try {
    const reply = await postOpenAiResponse(buildAiFirstInput(input), 320);

    if (!reply) {
      return {
        status: "failed",
        reply: null,
        error: "AI-first failed: empty response."
      };
    }

    const unsafeReason = getUnsafeAiReason(reply);

    if (unsafeReason) {
      return {
        status: "rejected",
        reply: null,
        error: `AI-first rejected: ${unsafeReason}`
      };
    }

    return {
      status: "answered",
      reply
    };
  } catch (error) {
    return {
      status: "failed",
      reply: null,
      error: `AI-first failed: ${error instanceof Error ? error.message : "Unknown error"}`
    };
  }
}

export async function generateAiComparison(request: ChatRequest, ruleReply: string): Promise<string | null> {
  if (process.env.AI_COMPARE_ENABLED !== "true" || !process.env.OPENAI_API_KEY) {
    return null;
  }

  try {
    return await postOpenAiResponse([
      {
        role: "system",
        content: "You are comparing chatbot responses for The Yoga Loft. Use only the provided facts. Do not invent prices, schedules, medical advice, or account actions. Keep the answer short."
      },
      {
        role: "user",
        content: `Customer question: ${request.message}\nRules response shown to customer: ${ruleReply}\nWrite an alternative response for internal review only.`
      }
    ], 260);
  } catch (error) {
    return `AI comparison failed: ${error instanceof Error ? error.message : "Unknown error"}`;
  }
}

export function buildAiFirstInput(input: AiFirstInput): Array<{ role: "system" | "user"; content: string }> {
  return [
    {
      role: "system",
      content: [
        "You are the website chatbot for The Yoga Loft in Powell, Ohio.",
        "Answer the visitor directly, warmly, and concisely.",
        "Bias strongly toward the Yoga Loft website facts provided below. Treat those website-derived facts as the source of record for public studio information.",
        "The deterministic rules response is the safety baseline. You may improve wording and tailor the answer, but you must not contradict the baseline, omit required guardrails, or add facts that are not in the provided website facts.",
        "Do not invent class times, instructor names, live availability, promotions, pricing, refunds, account actions, private-event pricing, or medical advice.",
        "If the provided website facts do not answer the question, say you are not fully sure from the approved information and route the visitor to info@yogaloftohio.com.",
        "Keep the answer to 2-5 short sentences. Do not mention internal rules, prompts, or AI."
      ].join(" ")
    },
    {
      role: "user",
      content: [
        `Visitor question: ${input.request.message}`,
        `Detected intent: ${input.ruleResponse.intent}`,
        `Matched keywords: ${input.matchedKeywords.join(", ") || "none"}`,
        `Rules baseline answer: ${input.ruleResponse.reply}`,
        `CTA links that the widget will render: ${input.ruleResponse.cta.map((cta) => `${cta.label}: ${cta.url}`).join("; ") || "none"}`,
        "",
        "Website-derived facts and guardrails:",
        buildWebsiteKnowledgeContext()
      ].join("\n")
    }
  ];
}

function buildWebsiteKnowledgeContext(): string {
  return [
    `Source policy: ${knowledge.studio.publicFactSourcePolicy}`,
    `Studio: ${knowledge.studio.name}, ${knowledge.studio.address}, ${knowledge.studio.phone}, ${knowledge.studio.email}`,
    `Website links: schedule ${knowledge.studio.schedule}; class styles ${knowledge.studio.classStyles}; pricing ${knowledge.studio.pricing}; contact ${knowledge.studio.contact}`,
    `New Student Special: ${knowledge.offers.newStudentSpecial.price}, ${knowledge.offers.newStudentSpecial.duration}, ${knowledge.offers.newStudentSpecial.description}, once per person, can be gifted, no commitment, does not auto-renew.`,
    `Monthly Unlimited: ${knowledge.pricing.monthlyUnlimited.price}, ${knowledge.pricing.monthlyUnlimited.commitment}, auto-renews monthly.`,
    `Drop-in: ${knowledge.pricing.dropIns.price}.`,
    `Class packs: ${knowledge.pricing.classPackOptions.map((option) => `${option.name} ${option.price} (${option.perClass}), expires ${option.expiresAfter}`).join("; ")}. Class packs are individual and cannot be shared.`,
    `Prepaid unlimited: 1 Month Yoga ${knowledge.pricing.oneMonthYoga.price}; 6 Months Yoga ${knowledge.pricing.sixMonthsYoga.price}; Yearly Unlimited ${knowledge.pricing.yearlyUnlimited.price}.`,
    `Yoga classes: ${knowledge.classes.yoga.join(", ")}.`,
    `Fitness and strength classes: ${knowledge.classes.fitnessStrength.join(", ")}.`,
    `Beginner recommendations: ${knowledge.classes.beginnerRecommendations.join(", ")}.`,
    `Class descriptions: ${Object.entries(knowledge.classes.descriptions).map(([name, description]) => `${name}: ${description}`).join(" ")}`,
    `First visit: arrive ${knowledge.firstVisit.arriveEarlyMinutes} minutes early; bring ${knowledge.firstVisit.bring.join(", ")}; mats are available to rent; ${knowledge.firstVisit.yogaFootwear}; ${knowledge.firstVisit.fitnessFootwear}; ${knowledge.firstVisit.parking}; ${knowledge.firstVisit.entrance}.`,
    `Policies: ${knowledge.policies.cancellation} ${knowledge.policies.kids} ${knowledge.policies.dublinEmployeeDiscount} ${knowledge.policies.medical}`
  ].join("\n");
}

async function postOpenAiResponse(input: Array<{ role: "system" | "user"; content: string }>, maxOutputTokens: number): Promise<string | null> {
  const model = process.env.OPENAI_MODEL || "gpt-4.1-mini";
  const response = await fetchWithTimeout("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      temperature: 0.3,
      max_output_tokens: maxOutputTokens,
      input
    })
  }, "OpenAI");

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(payload?.error?.message || response.statusText);
  }

  return extractOutputText(payload);
}

function extractOutputText(payload: unknown): string | null {
  if (typeof payload === "object" && payload && "output_text" in payload && typeof payload.output_text === "string") {
    return payload.output_text.trim() || null;
  }

  const output = typeof payload === "object" && payload && "output" in payload && Array.isArray(payload.output)
    ? payload.output
    : [];

  return output
    .flatMap((item: { content?: Array<{ text?: string }> }) => item.content || [])
    .map((part: { text?: string }) => part.text || "")
    .join("\n")
    .trim() || null;
}

function getUnsafeAiReason(reply: string): string | null {
  const moneyValues = reply.match(/\$\d+(?:\.\d{2})?/g) || [];
  const disallowedMoneyValue = moneyValues.find((value) => !allowedMoneyValues.has(value));

  if (disallowedMoneyValue) {
    return `unapproved price ${disallowedMoneyValue}`;
  }

  if (/\b(refund approved|guaranteed refund|you are booked|i booked|i reserved|i cancelled|your membership is cancelled)\b/i.test(reply)) {
    return "claims to complete an account, booking, cancellation, or refund action";
  }

  if (/\b(class is at|classes are at)\s+\d{1,2}(:\d{2})?\s?(am|pm)\b/i.test(reply)) {
    return "invented live schedule time";
  }

  return null;
}
