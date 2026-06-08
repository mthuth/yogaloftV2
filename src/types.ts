export type ChatIntent =
  | "NEW_STUDENT"
  | "PRICING"
  | "CLASS_STYLES"
  | "CLASS_RECOMMENDATION"
  | "SCHEDULE"
  | "BOOKING"
  | "WHAT_TO_BRING"
  | "LOCATION"
  | "CONTACT"
  | "PRIVATE_EVENT"
  | "GIFT_CARD"
  | "KIDS_TEENS"
  | "DUBLIN_EMPLOYEE_DISCOUNT"
  | "CANCELLATION_POLICY"
  | "REFUND"
  | "BILLING"
  | "MEMBERSHIP_CANCEL"
  | "MEMBERSHIP_FREEZE"
  | "ACCOUNT_LOGIN"
  | "LOST_ITEM"
  | "MEDICAL_LIMITATION"
  | "EXISTING_STUDENT"
  | "UNKNOWN";

export type ResponseSource = "rules" | "ai" | "fallback" | "lead_capture" | "mindbody";

export interface Cta {
  label: string;
  url: string;
}

export interface LeadPrompt {
  interestType: string;
  message: string;
  requiredFields: string[];
}

export interface ChatRequest {
  message: string;
  conversationId?: string;
  pageUrl?: string;
  history?: Array<{ role: "user" | "assistant"; content: string }>;
}

export interface ChatResponse {
  reply: string;
  intent: ChatIntent;
  source: ResponseSource;
  confidence: number;
  cta: Cta[];
  leadPrompt?: LeadPrompt;
}

export interface DetectedIntent {
  intent: ChatIntent;
  confidence: number;
  matchedKeywords: string[];
}

export interface LeadPayload {
  name?: string;
  email?: string;
  phone?: string;
  interestType?: string;
  message?: string;
  pageUrl?: string;
  conversationId?: string;
  source?: string;
  eventType?: string;
  eventDate?: string;
  numberOfPeople?: number | string;
  locationPreference?: string;
  website?: string;
  transcript?: Array<{ role: "user" | "assistant"; content: string }>;
}

export interface DeliveryResult {
  channel: "email" | "google_sheets" | "google_docs";
  status: "sent" | "dry_run" | "skipped" | "failed";
  message: string;
  error?: string;
}

export interface InteractionLogEntry {
  interaction_id: string;
  created_at: string;
  conversation_id: string | null;
  page_url: string | null;
  user_message: string;
  detected_intent: ChatIntent;
  confidence: number;
  matched_rule_id: string | null;
  rule_response: string | null;
  ai_response: string | null;
  final_response: string;
  response_source: ResponseSource;
  cta_labels: string[];
  cta_urls: string[];
  lead_triggered: boolean;
  lead_type: string | null;
  user_clicked_cta: string | null;
  reviewer_status: "unreviewed" | "approved_rule" | "prefer_ai" | "needs_new_rule" | "needs_human_handoff";
  reviewer_notes: string;
  error?: string;
}
