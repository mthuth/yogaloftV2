import { generateAiComparison, generateAiFirstAnswer, getChatbotResponseMode } from "./aiCompare.js";
import { detectIntent } from "./intents.js";
import { buildRuleResponse } from "./rules.js";
import { buildLiveScheduleResponse } from "./schedule.js";
import { createId, logInteraction } from "../logging/interactionLogger.js";
import type { ChatRequest, ChatResponse, InteractionLogEntry } from "../types.js";

export interface NormalizedChatRequest extends ChatRequest {
  message: string;
  conversationId: string;
  pageUrl: string;
}

export async function buildChatbotReply(request: NormalizedChatRequest): Promise<ChatResponse> {
  const detected = detectIntent(request.message);
  const ruleResponse = buildRuleResponse(detected.intent, detected.confidence, request.message);
  let responseForAi: ChatResponse & { matchedRuleId: string } = ruleResponse;
  let scheduleError: string | undefined;

  if (detected.intent === "SCHEDULE") {
    const scheduleResult = await buildLiveScheduleResponse(request.message, detected.confidence);

    if (scheduleResult.response) {
      responseForAi = scheduleResult.response;
    } else {
      scheduleError = scheduleResult.error;
    }
  }

  const aiFirst = await generateAiFirstAnswer({
    request,
    ruleResponse: responseForAi,
    matchedKeywords: detected.matchedKeywords
  });
  const responseMode = getChatbotResponseMode();
  const aiComparison = responseMode === "rules"
    ? await generateAiComparison(request, responseForAi.reply)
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
    conversation_id: request.conversationId,
    page_url: request.pageUrl || null,
    user_message: request.message,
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
  return publicResponse;
}
