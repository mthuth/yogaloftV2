import { describe, expect, it } from "vitest";
import { buildSourceChecks, evaluateSourceChecks, formatSourceDriftReport } from "../scripts/report-website-source-drift.js";

describe("website source drift report", () => {
  it("builds checks for the key public source-of-record facts", () => {
    const labels = buildSourceChecks().map((check) => check.label);

    expect(labels).toContain("New Student Special price");
    expect(labels).toContain("Monthly Unlimited price");
    expect(labels).toContain("Yoga class: Slow Flow");
    expect(labels).toContain("Fitness class: Barre Strength");
    expect(labels).toContain("Contact email");
  });

  it("marks missing source text as review-needed failures", () => {
    const checks = buildSourceChecks().slice(0, 1);
    const pages = new Map([
      [checks[0].sourceUrl, {
        ok: true,
        status: 200,
        text: "Yoga Loft pricing page without the expected offer"
      }]
    ]);
    const results = evaluateSourceChecks(checks, pages);

    expect(results[0].status).toBe("fail");
    expect(formatSourceDriftReport(results)).toContain("REVIEW_NEEDED");
  });
});
