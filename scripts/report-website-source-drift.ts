import { writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { knowledge } from "../src/data/knowledge.js";
import { fetchWithTimeout } from "../src/integrations/http.js";

type CheckKind = "pricing" | "class_styles" | "new_student_offer" | "schedule_link" | "contact";
type CheckStatus = "pass" | "fail" | "error";

interface SourceCheck {
  kind: CheckKind;
  label: string;
  sourceUrl: string;
  expected: string;
}

interface CheckResult extends SourceCheck {
  status: CheckStatus;
  detail: string;
}

function normalizeText(value: string): string {
  return value
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function containsExpected(pageText: string, expected: string): boolean {
  return normalizeText(pageText).includes(normalizeText(expected));
}

function priceAmount(value: string): string {
  return value.match(/\$\d+(?:\.\d{2})?/)?.[0] || value;
}

export function buildSourceChecks(): SourceCheck[] {
  const pricingUrl = knowledge.studio.pricing;
  const classStylesUrl = knowledge.studio.classStyles;
  const contactUrl = knowledge.studio.contact;
  const scheduleUrl = knowledge.studio.schedule;

  return [
    {
      kind: "new_student_offer",
      label: "New Student Special price",
      sourceUrl: pricingUrl,
      expected: knowledge.offers.newStudentSpecial.price
    },
    {
      kind: "new_student_offer",
      label: "New Student Special duration",
      sourceUrl: pricingUrl,
      expected: knowledge.offers.newStudentSpecial.duration
    },
    {
      kind: "pricing",
      label: "Monthly Unlimited price",
      sourceUrl: pricingUrl,
      expected: priceAmount(knowledge.pricing.monthlyUnlimited.price)
    },
    {
      kind: "pricing",
      label: "Drop-in price",
      sourceUrl: pricingUrl,
      expected: priceAmount(knowledge.pricing.dropIns.price)
    },
    ...knowledge.pricing.classPackOptions.map((option) => ({
      kind: "pricing" as const,
      label: option.name,
      sourceUrl: pricingUrl,
      expected: option.price
    })),
    ...knowledge.classes.yoga.map((className) => ({
      kind: "class_styles" as const,
      label: `Yoga class: ${className}`,
      sourceUrl: classStylesUrl,
      expected: className
    })),
    ...knowledge.classes.fitnessStrength.map((className) => ({
      kind: "class_styles" as const,
      label: `Fitness class: ${className}`,
      sourceUrl: classStylesUrl,
      expected: className
    })),
    {
      kind: "contact",
      label: "Contact email",
      sourceUrl: contactUrl,
      expected: knowledge.studio.email
    },
    {
      kind: "contact",
      label: "Contact phone",
      sourceUrl: contactUrl,
      expected: knowledge.studio.phone
    },
    {
      kind: "contact",
      label: "Street address",
      sourceUrl: contactUrl,
      expected: "9280 Dublin Rd"
    },
    {
      kind: "schedule_link",
      label: "Schedule page URL",
      sourceUrl: scheduleUrl,
      expected: "schedule"
    }
  ];
}

async function fetchSources(urls: string[]): Promise<Map<string, { ok: boolean; status: number; text: string; error?: string }>> {
  const pages = new Map<string, { ok: boolean; status: number; text: string; error?: string }>();

  await Promise.all(urls.map(async (url) => {
    try {
      const response = await fetchWithTimeout(url, {
        headers: {
          "User-Agent": "YogaLoftChatbotSourceDrift/0.1"
        }
      }, "Website source drift");
      pages.set(url, {
        ok: response.ok,
        status: response.status,
        text: await response.text()
      });
    } catch (error) {
      pages.set(url, {
        ok: false,
        status: 0,
        text: "",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  }));

  return pages;
}

export function evaluateSourceChecks(
  checks: SourceCheck[],
  pages: Map<string, { ok: boolean; status: number; text: string; error?: string }>
): CheckResult[] {
  return checks.map((check) => {
    const page = pages.get(check.sourceUrl);

    if (!page) {
      return {
        ...check,
        status: "error",
        detail: "Source page was not fetched."
      };
    }

    if (!page.ok) {
      return {
        ...check,
        status: "error",
        detail: page.error || `HTTP ${page.status}`
      };
    }

    if (!containsExpected(page.text, check.expected)) {
      return {
        ...check,
        status: "fail",
        detail: `Expected text not found: ${check.expected}`
      };
    }

    return {
      ...check,
      status: "pass",
      detail: "Found on source page."
    };
  });
}

export function formatSourceDriftReport(results: CheckResult[]): string {
  const createdAt = new Date().toISOString();
  const failures = results.filter((result) => result.status !== "pass");
  const lines = [
    "# Website Source Drift Report",
    "",
    `Generated: ${createdAt}`,
    `Result: ${failures.length === 0 ? "PASS" : "REVIEW_NEEDED"}`,
    "",
    "| Status | Kind | Fact | Source | Detail |",
    "| --- | --- | --- | --- | --- |",
    ...results.map((result) => [
      result.status.toUpperCase(),
      result.kind,
      result.label,
      result.sourceUrl,
      result.detail.replace(/\|/g, "\\|")
    ].join(" | "))
  ];

  return `${lines.join("\n")}\n`;
}

async function main(): Promise<void> {
  const checks = buildSourceChecks();
  const urls = [...new Set(checks.map((check) => check.sourceUrl))];
  const pages = await fetchSources(urls);
  const results = evaluateSourceChecks(checks, pages);
  const report = formatSourceDriftReport(results);
  const outputPath = process.env.SOURCE_DRIFT_REPORT_PATH;

  if (outputPath) {
    await writeFile(outputPath, report, "utf8");
  }

  process.stdout.write(report);

  if (results.some((result) => result.status !== "pass")) {
    process.exit(1);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
