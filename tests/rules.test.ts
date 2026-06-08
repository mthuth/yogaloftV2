import { describe, expect, it } from "vitest";
import { buildRuleResponse } from "../src/chatbot/rules.js";

describe("buildRuleResponse", () => {
  it("builds the new student flow", () => {
    const response = buildRuleResponse("NEW_STUDENT", 0.95);

    expect(response.reply).toContain("Gentle Yoga");
    expect(response.reply).toContain("Slow Flow");
    expect(response.reply).toContain("Deep Stretch");
    expect(response.reply).toContain("$59 New Student Special");
    expect(response.reply).toContain("1 month");
    expect(response.reply).toContain("once per person");
    expect(response.reply).toContain("no commitment");
    expect(response.reply).toContain("does not auto-renew");
    expect(response.cta.map((cta) => cta.label)).toEqual(["View New Student Special", "View Live Schedule"]);
  });

  it("answers new-student sub-questions without losing offer guardrails", () => {
    const membership = buildRuleResponse("NEW_STUDENT", 0.9, "Is the new student special a membership?");
    expect(membership.reply).toContain("not a monthly membership");
    expect(membership.reply).toContain("does not auto-renew");

    const vinyasa = buildRuleResponse("NEW_STUDENT", 0.9, "Is Vinyasa good for beginners?");
    expect(vinyasa.reply).toContain("Vinyasa Flow");
    expect(vinyasa.reply).toContain("Gentle Yoga");
    expect(vinyasa.reply).toContain("$59 New Student Special");
  });

  it("links schedule questions without inventing times", () => {
    const response = buildRuleResponse("SCHEDULE", 0.9);

    expect(response.reply).toContain("could not load live MINDBODY schedule data");
    expect(response.reply).toContain("live schedule");
    expect(response.reply).not.toMatch(/\b\d{1,2}:\d{2}\b/);
    expect(response.cta[0].url).toBe("https://www.yogaloftohio.com/schedule");
  });

  it("does not give medical advice", () => {
    const response = buildRuleResponse("MEDICAL_LIMITATION", 0.9);

    expect(response.reply).toContain("cannot give medical advice");
    expect(response.reply).toContain("cleared by your doctor");
    expect(response.reply).not.toContain("safe for your");
  });

  it("captures private event leads without quoting pricing", () => {
    const response = buildRuleResponse("PRIVATE_EVENT", 0.9);

    expect(response.reply).toContain("private classes and events");
    expect(response.reply).toContain("in-studio or offsite");
    expect(response.reply).toContain("do not quote private event pricing");
    expect(response.leadPrompt?.interestType).toBe("Private event");
  });

  it("answers class styles with website-derived descriptions and class styles CTA", () => {
    const response = buildRuleResponse("CLASS_STYLES", 0.9);

    expect(response.reply).toContain("Gentle Yoga: A calming, beginner-friendly class");
    expect(response.reply).toContain("Yoga and Meditation: A gentle class");
    expect(response.reply).toContain("Deep Stretch: A slow-paced class");
    expect(response.reply).toContain("Slow Flow: A beginner-to-intermediate class");
    expect(response.reply).toContain("Vinyasa Flow: A dynamic, full-body yoga class");
    expect(response.reply).toContain("Barre and strength classes:");
    expect(response.reply).toContain("Barre Strength: An energizing, low-impact fitness class");
    expect(response.reply).toContain("Total Body Conditioning: A high-intensity, full-body fitness class");
    expect(response.cta.map((cta) => cta.url)).toContain("https://www.yogaloftohio.com/yoga-classes");
  });

  it("answers class style sub-questions directly", () => {
    const deepStretch = buildRuleResponse("CLASS_STYLES", 0.9, "What is Deep Stretch?");
    expect(deepStretch.reply).toContain("Deep Stretch is a yoga class");
    expect(deepStretch.reply).toContain("slow-paced class");
    expect(deepStretch.reply).not.toContain("Total Body Conditioning");

    const comparison = buildRuleResponse("CLASS_STYLES", 0.9, "Tell me the difference between Vinyasa and Slow Flow.");
    expect(comparison.reply).toContain("Slow Flow");
    expect(comparison.reply).toContain("Vinyasa Flow");
    expect(comparison.reply).toContain("better first choice");

    const barre = buildRuleResponse("CLASS_STYLES", 0.9, "What is Barre Strength?");
    expect(barre.reply).toContain("Barre Strength is a fitness/strength class");
    expect(barre.reply).not.toContain("Barre Strength is a yoga class");

    const vinyasaBeginner = buildRuleResponse("CLASS_STYLES", 0.9, "Is Vinyasa good for beginners?");
    expect(vinyasaBeginner.reply).toContain("Vinyasa Flow");
    expect(vinyasaBeginner.reply).toContain("Gentle Yoga");
    expect(vinyasaBeginner.reply).toContain("brand new or nervous");
    expect(vinyasaBeginner.reply).not.toContain("Total Body Conditioning:");
  });

  it("answers pricing sub-questions from the website source", () => {
    const dropIn = buildRuleResponse("PRICING", 0.9, "Do you have drop-ins?");
    expect(dropIn.reply).toContain("$25/class");

    const classPacks = buildRuleResponse("PRICING", 0.9, "Do class packs expire?");
    expect(classPacks.reply).toContain("5 Class Package is $115");
    expect(classPacks.reply).toContain("expires 3 months");
    expect(classPacks.reply).toContain("10 Class Package is $200");
    expect(classPacks.reply).toContain("20 Class Package is $300");
    expect(classPacks.reply).toContain("cannot be shared");

    const commitment = buildRuleResponse("PRICING", 0.9, "Is there a contract?");
    expect(commitment.reply).toContain("New Student Special has no commitment");
    expect(commitment.reply).toContain("Monthly Unlimited is $119/month");
    expect(commitment.reply).toContain("3-month commitment");

    const membershipShare = buildRuleResponse("PRICING", 0.9, "Can I share a membership with family?");
    expect(membershipShare.source).toBe("lead_capture");
    expect(membershipShare.reply).toContain("not something the chatbot should guess about");
    expect(membershipShare.reply).toContain("Class packs are tied to an individual account");

    const introOnce = buildRuleResponse("PRICING", 0.9, "Can I buy the intro special more than once?");
    expect(introOnce.reply).toContain("once per person");
    expect(introOnce.reply).toContain("does not auto-renew");
  });

  it("answers recommendation sub-questions directly", () => {
    const balance = buildRuleResponse("CLASS_RECOMMENDATION", 0.9, "What class is best for balance?");
    expect(balance.reply).toContain("Slow Flow");
    expect(balance.reply).toContain("balance");

    const meditation = buildRuleResponse("CLASS_RECOMMENDATION", 0.9, "What class should I take if I want meditation?");
    expect(meditation.reply).toContain("Yoga and Meditation");

    const weights = buildRuleResponse("CLASS_RECOMMENDATION", 0.9, "I want a workout with weights.");
    expect(weights.reply).toContain("Barre Strength");
    expect(weights.reply).toContain("Total Body Conditioning");
  });

  it("answers first-visit sub-questions directly", () => {
    expect(buildRuleResponse("WHAT_TO_BRING", 0.9, "Do I need a yoga mat?").reply).toContain("Mats are also available to rent");
    expect(buildRuleResponse("WHAT_TO_BRING", 0.9, "Do I wear shoes for barre?").reply).toContain("athletic shoes are recommended");
    expect(buildRuleResponse("WHAT_TO_BRING", 0.9, "Where do I park?").reply).toContain("park in front of the building");
    expect(buildRuleResponse("WHAT_TO_BRING", 0.9, "Which door do I use?").reply).toContain("door on the left side");
  });

  it("answers contact and location with public website facts", () => {
    const location = buildRuleResponse("LOCATION", 0.9, "Where are you located?");
    expect(location.reply).toContain("9280 Dublin Rd");
    expect(location.reply).toContain("Powell, OH 43065");

    const phone = buildRuleResponse("CONTACT", 0.9, "What is your phone number?");
    expect(phone.reply).toContain("614-705-6399");
    expect(phone.leadPrompt?.interestType).toBe("Question");
  });

  it("keeps medical and prenatal guardrails", () => {
    const prenatal = buildRuleResponse("MEDICAL_LIMITATION", 0.9, "Do you have prenatal yoga?");

    expect(prenatal.reply).toContain("cannot give medical advice");
    expect(prenatal.reply).toContain("does not have a separate prenatal yoga class");
    expect(prenatal.reply).toContain("cleared by your doctor");

    const modifications = buildRuleResponse("MEDICAL_LIMITATION", 0.9, "Can classes be modified?");
    expect(modifications.reply).toContain("cannot give medical advice");
    expect(modifications.reply).toContain("classes can often be modified");
    expect(modifications.reply).toContain("cleared by your doctor");
  });

  it("routes account-specific support requests to lead capture", () => {
    const freeze = buildRuleResponse("MEMBERSHIP_FREEZE", 0.9, "Can I pause my membership?");
    expect(freeze.source).toBe("lead_capture");
    expect(freeze.reply).toContain("pause or freeze requests");

    const login = buildRuleResponse("ACCOUNT_LOGIN", 0.9, "I cannot log into Mindbody.");
    expect(login.source).toBe("lead_capture");
    expect(login.leadPrompt?.interestType).toBe("Account login");

    const lostItem = buildRuleResponse("LOST_ITEM", 0.9, "Did anyone find my mat?");
    expect(lostItem.source).toBe("lead_capture");
    expect(lostItem.leadPrompt?.interestType).toBe("Lost item");
  });
});
