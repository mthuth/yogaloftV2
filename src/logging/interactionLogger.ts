import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { appendInteractionToGoogleDoc } from "../integrations/googleDocs.js";
import { appendInteractionToGoogleSheets } from "../integrations/googleSheets.js";
import type { InteractionLogEntry } from "../types.js";

const logDir = path.join(process.cwd(), "logs");

export function createId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export async function appendJsonl(filename: string, payload: unknown): Promise<void> {
  await mkdir(logDir, { recursive: true });
  await appendFile(path.join(logDir, filename), `${JSON.stringify(payload)}\n`, "utf8");
}

export async function logInteraction(entry: InteractionLogEntry): Promise<void> {
  await appendJsonl("chatbot-interactions.jsonl", entry);
  const deliveryResults = await Promise.all([
    appendInteractionToGoogleSheets(entry),
    appendInteractionToGoogleDoc(entry)
  ]);

  for (const result of deliveryResults) {
    if (result.status !== "failed") {
      continue;
    }

    await appendJsonl("chatbot-interaction-delivery-errors.jsonl", {
      interaction_id: entry.interaction_id,
      created_at: new Date().toISOString(),
      channel: result.channel,
      message: result.message,
      error: result.error
    });
  }
}

export async function logEvent(event: Record<string, unknown>): Promise<void> {
  await appendJsonl("chatbot-events.jsonl", {
    event_id: createId("evt"),
    created_at: new Date().toISOString(),
    ...event
  });
}

export async function logLead(event: Record<string, unknown>): Promise<void> {
  await appendJsonl("chatbot-leads.jsonl", {
    lead_log_id: createId("leadlog"),
    created_at: new Date().toISOString(),
    ...event
  });
}
