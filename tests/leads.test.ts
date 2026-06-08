import { describe, expect, it } from "vitest";
import { validateLeadPayload } from "../src/chatbot/leads.js";
import { submitLead } from "../src/routes/leadHandlers.js";
import type { DeliveryResult } from "../src/types.js";

const sentEmail: DeliveryResult = {
  channel: "email",
  status: "sent",
  message: "sent"
};

const failedSheets: DeliveryResult = {
  channel: "google_sheets",
  status: "failed",
  message: "failed",
  error: "network"
};

describe("validateLeadPayload", () => {
  it("requires name, email, and message", () => {
    const result = validateLeadPayload({});

    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Name is required.");
    expect(result.errors).toContain("Email is required.");
    expect(result.errors).toContain("Message is required.");
  });

  it("validates email format", () => {
    const result = validateLeadPayload({
      name: "Jane",
      email: "not-email",
      interestType: "Question",
      message: "Help"
    });

    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Email must be valid.");
  });

  it("requires private event fields", () => {
    const result = validateLeadPayload({
      name: "Jane",
      email: "jane@example.com",
      interestType: "Private event",
      message: "Birthday party"
    });

    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Phone is required for private events.");
    expect(result.errors).toContain("Event type is required for private events.");
    expect(result.errors).toContain("Preferred date is required for private events.");
    expect(result.errors).toContain("Location preference is required for private events.");
    expect(result.errors).toContain("Number of people is required for private events.");
  });

  it("rejects honeypot submissions", () => {
    const result = validateLeadPayload({
      name: "Jane",
      email: "jane@example.com",
      interestType: "Question",
      message: "Help",
      website: "spam"
    });

    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Spam check failed.");
  });
});

describe("submitLead", () => {
  it("succeeds when email succeeds and sheets fails", async () => {
    const result = await submitLead({
      name: "Jane",
      email: "jane@example.com",
      interestType: "Question",
      message: "Help"
    }, {
      email: async () => sentEmail,
      sheets: async () => failedSheets
    });

    expect(result.ok).toBe(true);
    expect(result.body.success).toBe(true);
  });

  it("fails when both routes fail", async () => {
    const failedEmail: DeliveryResult = {
      channel: "email",
      status: "failed",
      message: "failed",
      error: "network"
    };

    const result = await submitLead({
      name: "Jane",
      email: "jane@example.com",
      interestType: "Question",
      message: "Help"
    }, {
      email: async () => failedEmail,
      sheets: async () => failedSheets
    });

    expect(result.ok).toBe(false);
    expect(result.status).toBe(502);
  });
});

