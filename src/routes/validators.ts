import type { ChatRequest } from "../types.js";

export interface ValidationResult<T> {
  valid: boolean;
  errors: string[];
  value?: T;
}

export interface EventRequest {
  conversationId: string | null;
  eventType: string;
  pageUrl: string | null;
  metadata: Record<string, unknown>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function cleanString(value: unknown, maxLength: number): string {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function validateOptionalString(value: unknown, fieldName: string, maxLength: number, errors: string[]): string | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }

  if (typeof value !== "string") {
    errors.push(`${fieldName} must be a string.`);
    return undefined;
  }

  const cleaned = value.trim();
  if (cleaned.length > maxLength) {
    errors.push(`${fieldName} must be ${maxLength} characters or fewer.`);
    return undefined;
  }

  return cleaned;
}

export function validateChatRequest(payload: unknown): ValidationResult<ChatRequest> {
  const errors: string[] = [];

  if (!isRecord(payload)) {
    return {
      valid: false,
      errors: ["Request body must be an object."]
    };
  }

  const message = cleanString(payload.message, 1000);
  if (!message) {
    errors.push("Message is required.");
  }

  const conversationId = validateOptionalString(payload.conversationId, "conversationId", 100, errors);
  const pageUrl = validateOptionalString(payload.pageUrl, "pageUrl", 1000, errors);
  let history: ChatRequest["history"];

  if (payload.history !== undefined) {
    if (!Array.isArray(payload.history)) {
      errors.push("history must be an array.");
    } else if (payload.history.length > 12) {
      errors.push("history must include 12 messages or fewer.");
    } else {
      history = [];
      payload.history.forEach((item, index) => {
        if (!isRecord(item)) {
          errors.push(`history[${index}] must be an object.`);
          return;
        }

        const role = item.role;
        const content = cleanString(item.content, 1000);

        if (role !== "user" && role !== "assistant") {
          errors.push(`history[${index}].role must be user or assistant.`);
        }

        if (!content) {
          errors.push(`history[${index}].content is required.`);
        }

        if ((role === "user" || role === "assistant") && content) {
          history?.push({ role, content });
        }
      });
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
    value: {
      message,
      conversationId,
      pageUrl,
      history
    }
  };
}

export function validateEventRequest(payload: unknown): ValidationResult<EventRequest> {
  const errors: string[] = [];

  if (!isRecord(payload)) {
    return {
      valid: false,
      errors: ["Request body must be an object."]
    };
  }

  const eventType = cleanString(payload.eventType, 100);
  if (!eventType) {
    errors.push("eventType is required.");
  }

  const conversationId = validateOptionalString(payload.conversationId, "conversationId", 100, errors) || null;
  const pageUrl = validateOptionalString(payload.pageUrl, "pageUrl", 1000, errors) || null;
  let metadata: Record<string, unknown> = {};

  if (payload.metadata !== undefined) {
    if (!isRecord(payload.metadata)) {
      errors.push("metadata must be an object.");
    } else if (JSON.stringify(payload.metadata).length > 4000) {
      errors.push("metadata must be 4000 characters or fewer.");
    } else {
      metadata = payload.metadata;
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
    value: {
      conversationId,
      eventType,
      pageUrl,
      metadata
    }
  };
}
