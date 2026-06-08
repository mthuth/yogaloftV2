import express, { type NextFunction, type Request, type Response } from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { detectIntent } from "./chatbot/intents.js";
import { buildRuleResponse } from "./chatbot/rules.js";
import { buildLiveScheduleResponse } from "./chatbot/schedule.js";
import { generateAiComparison, generateAiFirstAnswer, getChatbotResponseMode } from "./chatbot/aiCompare.js";
import { getMindbodyStatus, getScheduleWeek } from "./integrations/mindbody.js";
import { getDeliveryReadiness } from "./integrations/readiness.js";
import { createId, logEvent, logInteraction } from "./logging/interactionLogger.js";
import { submitLead } from "./routes/leadHandlers.js";
import type { ChatRequest, ChatResponse, InteractionLogEntry, LeadPayload } from "./types.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");
const publicDir = path.join(projectRoot, "public");

const rateLimitWindowMs = 60_000;
const rateLimitMaxRequests = 60;
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

function getAllowedOrigins(): string[] {
  return (process.env.ALLOWED_ORIGINS || "http://localhost:3000,https://www.yogaloftohio.com,https://yogaloftohio.com")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function corsMiddleware(req: Request, res: Response, next: NextFunction): void {
  const allowedOrigins = getAllowedOrigins();
  const origin = req.headers.origin;

  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  } else if (!origin && process.env.NODE_ENV !== "production") {
    res.setHeader("Access-Control-Allow-Origin", "*");
  }

  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  next();
}

function rateLimitMiddleware(req: Request, res: Response, next: NextFunction): void {
  const key = `${req.ip}:${req.path}`;
  const now = Date.now();
  const current = rateLimitMap.get(key);

  if (!current || current.resetAt <= now) {
    rateLimitMap.set(key, {
      count: 1,
      resetAt: now + rateLimitWindowMs
    });
    next();
    return;
  }

  current.count += 1;

  if (current.count > rateLimitMaxRequests) {
    res.status(429).json({
      error: "Too many requests. Please try again shortly."
    });
    return;
  }

  next();
}

function sanitizeMessage(value: unknown): string {
  return typeof value === "string" ? value.trim().slice(0, 1000) : "";
}

export function createApp(): express.Express {
  const app = express();

  app.disable("x-powered-by");
  app.use(corsMiddleware);
  app.use(rateLimitMiddleware);
  app.use(express.json({ limit: "100kb" }));
  app.use(express.static(publicDir, {
    maxAge: process.env.NODE_ENV === "production" ? "1h" : 0
  }));

  app.get("/healthz", (_req, res) => {
    res.json({
      ok: true,
      service: "yogaloft-v2-chatbot"
    });
  });

  app.get("/api/chatbot-readiness", (_req, res) => {
    res.json({
      ok: true,
      delivery: getDeliveryReadiness()
    });
  });

  app.get("/api/mindbody/status", (_req, res) => {
    res.json({
      ok: true,
      mindbody: getMindbodyStatus()
    });
  });

  app.get("/api/schedule", async (req, res) => {
    try {
      const start = typeof req.query.start === "string" ? req.query.start : null;
      const days = typeof req.query.days === "string" ? Number(req.query.days) : 7;
      const schedule = await getScheduleWeek({
        startDate: start,
        days: Number.isFinite(days) ? days : 7
      });

      res.json({
        ok: true,
        schedule
      });
    } catch (error) {
      res.status(503).json({
        ok: false,
        error: error instanceof Error ? error.message : "Unable to load schedule."
      });
    }
  });

  app.post("/api/chatbot", async (req: Request<unknown, unknown, ChatRequest>, res) => {
    const message = sanitizeMessage(req.body.message);
    const conversationId = typeof req.body.conversationId === "string" && req.body.conversationId.trim()
      ? req.body.conversationId.trim().slice(0, 100)
      : createId("conv");
    const pageUrl = typeof req.body.pageUrl === "string" ? req.body.pageUrl.trim().slice(0, 1000) : "";

    if (!message) {
      res.status(400).json({
        error: "Message is required."
      });
      return;
    }

    const detected = detectIntent(message);
    const ruleResponse = buildRuleResponse(detected.intent, detected.confidence, message);
    let responseForAi: ChatResponse & { matchedRuleId: string } = ruleResponse;
    let scheduleError: string | undefined;

    if (detected.intent === "SCHEDULE") {
      const scheduleResult = await buildLiveScheduleResponse(message, detected.confidence);

      if (scheduleResult.response) {
        responseForAi = scheduleResult.response;
      } else {
        scheduleError = scheduleResult.error;
      }
    }

    const requestForAi = {
      ...req.body,
      message,
      conversationId,
      pageUrl
    };
    const aiFirst = await generateAiFirstAnswer({
      request: requestForAi,
      ruleResponse: responseForAi,
      matchedKeywords: detected.matchedKeywords
    });
    const responseMode = getChatbotResponseMode();
    const aiComparison = responseMode === "rules"
      ? await generateAiComparison(requestForAi, responseForAi.reply)
      : null;
    const finalResponse: ChatResponse & { matchedRuleId?: string } = aiFirst.reply
      ? {
        ...responseForAi,
        reply: aiFirst.reply,
        source: "ai"
      }
      : responseForAi;
    const aiLogText = aiFirst.reply || aiFirst.error || aiComparison;

    const logEntry: InteractionLogEntry = {
      interaction_id: createId("int"),
      created_at: new Date().toISOString(),
      conversation_id: conversationId,
      page_url: pageUrl || null,
      user_message: message,
      detected_intent: detected.intent,
      confidence: detected.confidence,
      matched_rule_id: responseForAi.matchedRuleId,
      rule_response: ruleResponse.reply,
      ai_response: aiLogText,
      final_response: finalResponse.reply,
      response_source: finalResponse.source,
      cta_labels: finalResponse.cta.map((cta) => cta.label),
      cta_urls: finalResponse.cta.map((cta) => cta.url),
      lead_triggered: Boolean(finalResponse.leadPrompt),
      lead_type: finalResponse.leadPrompt?.interestType || null,
      user_clicked_cta: null,
      reviewer_status: "unreviewed",
      reviewer_notes: "",
      error: aiFirst.status === "failed" || aiFirst.status === "rejected" ? aiFirst.error : scheduleError
    };

    await logInteraction(logEntry).catch(() => undefined);

    const { matchedRuleId: _matchedRuleId, ...publicResponse } = finalResponse;
    res.json(publicResponse);
  });

  app.post("/api/chatbot-lead", async (req: Request<unknown, unknown, LeadPayload>, res) => {
    const result = await submitLead(req.body);
    res.status(result.status).json(result.body);
  });

  app.post("/api/chatbot-event", async (req, res) => {
    await logEvent({
      conversation_id: typeof req.body.conversationId === "string" ? req.body.conversationId.slice(0, 100) : null,
      event_type: typeof req.body.eventType === "string" ? req.body.eventType.slice(0, 100) : "unknown",
      page_url: typeof req.body.pageUrl === "string" ? req.body.pageUrl.slice(0, 1000) : null,
      metadata: req.body.metadata && typeof req.body.metadata === "object" ? req.body.metadata : {}
    }).catch(() => undefined);

    res.json({
      success: true
    });
  });

  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    res.status(500).json({
      error: error instanceof Error ? error.message : "Internal server error."
    });
  });

  return app;
}
