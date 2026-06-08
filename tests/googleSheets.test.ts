import { describe, expect, it } from "vitest";
import { interactionToRow } from "../src/integrations/googleSheets.js";
import type { InteractionLogEntry } from "../src/types.js";

describe("interactionToRow", () => {
  it("formats chatbot interactions for the review spreadsheet", () => {
    const entry: InteractionLogEntry = {
      interaction_id: "int_test",
      created_at: "2026-06-07T12:00:00.000Z",
      conversation_id: "conv_test",
      page_url: "https://www.yogaloftohio.com/",
      user_message: "I am new. Where should I start?",
      detected_intent: "NEW_STUDENT",
      confidence: 0.95,
      matched_rule_id: "new_student_start",
      rule_response: "Try a beginner-friendly class.",
      ai_response: "Gentle Yoga is a good start.",
      final_response: "Welcome! Gentle Yoga is a good place to start.",
      response_source: "ai",
      cta_labels: ["View New Student Special"],
      cta_urls: ["https://www.yogaloftohio.com/pricing"],
      lead_triggered: false,
      lead_type: null,
      user_clicked_cta: null,
      reviewer_status: "unreviewed",
      reviewer_notes: "",
      error: undefined
    };

    expect(interactionToRow(entry)).toEqual([
      "int_test",
      "2026-06-07T12:00:00.000Z",
      "conv_test",
      "https://www.yogaloftohio.com/",
      "I am new. Where should I start?",
      "NEW_STUDENT",
      "0.95",
      "new_student_start",
      "Try a beginner-friendly class.",
      "Gentle Yoga is a good start.",
      "Welcome! Gentle Yoga is a good place to start.",
      "ai",
      "View New Student Special",
      "https://www.yogaloftohio.com/pricing",
      "no",
      "",
      "",
      "unreviewed",
      "",
      ""
    ]);
  });
});
