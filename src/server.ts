import express, { type NextFunction, type Request, type Response } from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildChatbotReply } from "./chatbot/chatService.js";
import { getMindbodyStatus, getScheduleWeek } from "./integrations/mindbody.js";
import { getDeliveryReadiness } from "./integrations/readiness.js";
import { createId, logEvent } from "./logging/interactionLogger.js";
import { registerInternalReviewRoutes } from "./routes/internalReview.js";
import { submitLead } from "./routes/leadHandlers.js";
import { validateChatRequest, validateEventRequest } from "./routes/validators.js";
import type { ChatRequest, LeadPayload } from "./types.js";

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

export function createApp(): express.Express {
  const app = express();

  app.disable("x-powered-by");
  app.use(corsMiddleware);
  app.use(rateLimitMiddleware);
  app.use(express.json({ limit: "100kb" }));
  app.use(express.static(publicDir, {
    maxAge: process.env.NODE_ENV === "production" ? "1h" : 0
  }));
  registerInternalReviewRoutes(app);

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
    const validation = validateChatRequest(req.body);

    if (!validation.valid || !validation.value) {
      res.status(400).json({
        error: "Chat validation failed.",
        errors: validation.errors
      });
      return;
    }

    const message = validation.value.message;
    const conversationId = validation.value.conversationId || createId("conv");
    const pageUrl = validation.value.pageUrl || "";

    const response = await buildChatbotReply({
      ...validation.value,
      message,
      conversationId,
      pageUrl
    });

    res.json(response);
  });

  app.post("/api/chatbot-lead", async (req: Request<unknown, unknown, LeadPayload>, res) => {
    const result = await submitLead(req.body);
    res.status(result.status).json(result.body);
  });

  app.post("/api/chatbot-event", async (req, res) => {
    const validation = validateEventRequest(req.body);

    if (!validation.valid || !validation.value) {
      res.status(400).json({
        error: "Event validation failed.",
        errors: validation.errors
      });
      return;
    }

    await logEvent({
      conversation_id: validation.value.conversationId,
      event_type: validation.value.eventType,
      page_url: validation.value.pageUrl,
      metadata: validation.value.metadata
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
