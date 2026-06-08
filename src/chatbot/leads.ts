import type { LeadPayload } from "../types.js";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const allowedInterestTypes = new Set([
  "New student",
  "Membership question",
  "Private class",
  "Private event",
  "Billing issue",
  "Class recommendation",
  "Corporate/private event",
  "Account login",
  "Lost item",
  "Question",
  "Other"
]);

export interface LeadValidationResult {
  valid: boolean;
  errors: string[];
  normalized?: Required<Pick<LeadPayload, "name" | "email" | "interestType" | "message">> & LeadPayload;
}

function clean(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function validateLeadPayload(payload: LeadPayload): LeadValidationResult {
  const errors: string[] = [];
  const name = clean(payload.name);
  const email = clean(payload.email);
  const phone = clean(payload.phone);
  const interestType = clean(payload.interestType) || "Question";
  const message = clean(payload.message);

  if (clean(payload.website)) {
    errors.push("Spam check failed.");
  }

  if (!name) {
    errors.push("Name is required.");
  }

  if (!email) {
    errors.push("Email is required.");
  } else if (!emailPattern.test(email)) {
    errors.push("Email must be valid.");
  }

  if (!allowedInterestTypes.has(interestType)) {
    errors.push("Interest type is not supported.");
  }

  if (!message) {
    errors.push("Message is required.");
  }

  if (interestType === "Private event" || interestType === "Corporate/private event") {
    if (!phone) {
      errors.push("Phone is required for private events.");
    }

    if (!clean(payload.eventType)) {
      errors.push("Event type is required for private events.");
    }

    if (!clean(payload.eventDate)) {
      errors.push("Preferred date is required for private events.");
    }

    if (!clean(payload.locationPreference)) {
      errors.push("Location preference is required for private events.");
    }

    const count = Number(payload.numberOfPeople);
    if (!Number.isFinite(count) || count <= 0) {
      errors.push("Number of people is required for private events.");
    }
  }

  if (errors.length > 0) {
    return {
      valid: false,
      errors
    };
  }

  return {
    valid: true,
    errors: [],
    normalized: {
      ...payload,
      name,
      email,
      phone,
      interestType,
      message,
      source: clean(payload.source) || "website_chatbot",
      pageUrl: clean(payload.pageUrl),
      conversationId: clean(payload.conversationId),
      eventType: clean(payload.eventType),
      eventDate: clean(payload.eventDate),
      locationPreference: clean(payload.locationPreference)
    }
  };
}

