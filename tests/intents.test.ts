import { describe, expect, it } from "vitest";
import { detectIntent } from "../src/chatbot/intents.js";

describe("detectIntent", () => {
  it("detects new student questions", () => {
    expect(detectIntent("I am new and not flexible. Where should I start?").intent).toBe("NEW_STUDENT");
    expect(detectIntent("Do I need to be flexible before I come?").intent).toBe("NEW_STUDENT");
    expect(detectIntent("What should I try for my first class?").intent).toBe("NEW_STUDENT");
  });

  it("detects pricing questions", () => {
    expect(detectIntent("How much does monthly unlimited cost?").intent).toBe("PRICING");
    expect(detectIntent("high i have a question about pricing?").intent).toBe("PRICING");
    expect(detectIntent("Do class packs expire?").intent).toBe("PRICING");
    expect(detectIntent("Can I buy the intro special more than once?").intent).toBe("PRICING");
  });

  it("detects schedule questions", () => {
    expect(detectIntent("What classes are tonight?").intent).toBe("SCHEDULE");
    expect(detectIntent("Are there beginner classes tomorrow?").intent).toBe("SCHEDULE");
    expect(detectIntent("Who teaches Saturday morning?").intent).toBe("SCHEDULE");
    expect(detectIntent("How do I know if a class is full?").intent).toBe("SCHEDULE");
  });

  it("detects private event questions", () => {
    expect(detectIntent("Do you do private birthday parties?").intent).toBe("PRIVATE_EVENT");
  });

  it("detects medical questions", () => {
    expect(detectIntent("Is yoga safe for my back pain?").intent).toBe("MEDICAL_LIMITATION");
    expect(detectIntent("Do you have prenatal yoga?").intent).toBe("MEDICAL_LIMITATION");
    expect(detectIntent("Can classes be modified?").intent).toBe("MEDICAL_LIMITATION");
  });

  it("detects billing and refund questions", () => {
    expect(detectIntent("I was charged twice").intent).toBe("BILLING");
    expect(detectIntent("Can I get a refund?").intent).toBe("REFUND");
  });

  it("detects membership account-management questions before generic pricing", () => {
    expect(detectIntent("Can I cancel my membership?").intent).toBe("MEMBERSHIP_CANCEL");
    expect(detectIntent("Can I pause my membership?").intent).toBe("MEMBERSHIP_FREEZE");
  });

  it("detects Mindbody login issues before booking", () => {
    expect(detectIntent("I cannot log into Mindbody.").intent).toBe("ACCOUNT_LOGIN");
    expect(detectIntent("I forgot my password.").intent).toBe("ACCOUNT_LOGIN");
  });

  it("detects lost item wording before first-visit mat guidance", () => {
    expect(detectIntent("Did anyone find my mat?").intent).toBe("LOST_ITEM");
  });

  it("detects kids and discount questions", () => {
    expect(detectIntent("Do you have kids classes?").intent).toBe("KIDS_TEENS");
    expect(detectIntent("Can my 14 year old attend class?").intent).toBe("KIDS_TEENS");
    expect(detectIntent("Can my 10-year-old come with me?").intent).toBe("KIDS_TEENS");
    expect(detectIntent("Do you have a Dublin City Schools discount?").intent).toBe("DUBLIN_EMPLOYEE_DISCOUNT");
    expect(detectIntent("Do teachers get a discount?").intent).toBe("DUBLIN_EMPLOYEE_DISCOUNT");
  });

  it("does not match teen inside unrelated words", () => {
    expect(detectIntent("Tell me the difference between Vinyasa and Slow Flow.").intent).toBe("CLASS_STYLES");
    expect(detectIntent("What is the difference between yoga and barre?").intent).toBe("CLASS_STYLES");
  });

  it("detects exact class-style questions before broad recommendations", () => {
    expect(detectIntent("What is Deep Stretch?").intent).toBe("CLASS_STYLES");
    expect(detectIntent("What is Barre Strength?").intent).toBe("CLASS_STYLES");
    expect(detectIntent("Is Total Body Conditioning yoga?").intent).toBe("CLASS_STYLES");
  });

  it("detects first-visit logistics", () => {
    expect(detectIntent("Which door do I use?").intent).toBe("WHAT_TO_BRING");
    expect(detectIntent("Do I need to arrive early?").intent).toBe("WHAT_TO_BRING");
    expect(detectIntent("Do I wear shoes for barre?").intent).toBe("WHAT_TO_BRING");
  });

  it("detects booking phrasing that does not mention reserve", () => {
    expect(detectIntent("Can I just stop by before signing up?").intent).toBe("BOOKING");
  });

  it("detects class cancellation and account-change phrasing", () => {
    expect(detectIntent("How late can I cancel a class?").intent).toBe("CANCELLATION_POLICY");
    expect(detectIntent("Can I switch from a class pack to monthly unlimited?").intent).toBe("EXISTING_STUDENT");
  });

  it("detects holiday gift phrasing", () => {
    expect(detectIntent("Do you sell holiday gifts?").intent).toBe("GIFT_CARD");
  });

  it("routes unapproved specific topics to unknown instead of broad bring guidance", () => {
    expect(detectIntent("Can I bring my dog?").intent).toBe("UNKNOWN");
  });

  it("falls back to unknown", () => {
    expect(detectIntent("Do you sell candles?").intent).toBe("UNKNOWN");
  });
});
