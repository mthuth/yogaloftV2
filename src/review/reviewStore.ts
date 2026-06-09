import { readFile } from "node:fs/promises";
import path from "node:path";
import { appendJsonl, createId } from "../logging/interactionLogger.js";
import type { ChatIntent, InteractionLogEntry, ResponseSource } from "../types.js";

export type ReviewerStatus = InteractionLogEntry["reviewer_status"];

export interface InteractionReviewEntry {
  review_id: string;
  created_at: string;
  interaction_id: string;
  reviewer_status: ReviewerStatus;
  reviewer_notes: string;
}

export interface ReviewListFilters {
  limit?: number;
  status?: ReviewerStatus;
  intent?: ChatIntent;
  source?: ResponseSource;
}

export interface ReviewInteraction extends InteractionLogEntry {
  latest_reviewed_at: string | null;
}

const logDir = path.join(process.cwd(), "logs");
const interactionLogFile = "chatbot-interactions.jsonl";
const reviewLogFile = "chatbot-interaction-reviews.jsonl";

const allowedReviewerStatuses = new Set<ReviewerStatus>([
  "unreviewed",
  "approved_rule",
  "prefer_ai",
  "needs_new_rule",
  "needs_human_handoff"
]);

async function readJsonl<T>(filename: string): Promise<T[]> {
  try {
    const text = await readFile(path.join(logDir, filename), "utf8");
    return text
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .flatMap((line) => {
        try {
          return [JSON.parse(line) as T];
        } catch {
          return [];
        }
      });
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return [];
    }

    throw error;
  }
}

export function isReviewerStatus(value: unknown): value is ReviewerStatus {
  return typeof value === "string" && allowedReviewerStatuses.has(value as ReviewerStatus);
}

export async function listReviewInteractions(filters: ReviewListFilters = {}): Promise<ReviewInteraction[]> {
  const limit = Math.min(Math.max(Number(filters.limit) || 50, 1), 200);
  const [interactions, reviews] = await Promise.all([
    readJsonl<InteractionLogEntry>(interactionLogFile),
    readJsonl<InteractionReviewEntry>(reviewLogFile)
  ]);
  const latestReviewByInteraction = new Map<string, InteractionReviewEntry>();

  for (const review of reviews) {
    latestReviewByInteraction.set(review.interaction_id, review);
  }

  return interactions
    .map((interaction) => {
      const review = latestReviewByInteraction.get(interaction.interaction_id);
      return {
        ...interaction,
        reviewer_status: review?.reviewer_status || interaction.reviewer_status,
        reviewer_notes: review?.reviewer_notes || interaction.reviewer_notes,
        latest_reviewed_at: review?.created_at || null
      };
    })
    .filter((interaction) => !filters.status || interaction.reviewer_status === filters.status)
    .filter((interaction) => !filters.intent || interaction.detected_intent === filters.intent)
    .filter((interaction) => !filters.source || interaction.response_source === filters.source)
    .sort((left, right) => right.created_at.localeCompare(left.created_at))
    .slice(0, limit);
}

export async function appendInteractionReview(input: {
  interactionId: string;
  reviewerStatus: ReviewerStatus;
  reviewerNotes: string;
}): Promise<InteractionReviewEntry> {
  const review: InteractionReviewEntry = {
    review_id: createId("review"),
    created_at: new Date().toISOString(),
    interaction_id: input.interactionId,
    reviewer_status: input.reviewerStatus,
    reviewer_notes: input.reviewerNotes
  };

  await appendJsonl(reviewLogFile, review);
  return review;
}
