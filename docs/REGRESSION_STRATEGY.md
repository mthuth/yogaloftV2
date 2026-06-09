# Regression Strategy

## Purpose

This repo treats chatbot guardrails and public-fact accuracy as product contracts. Refactors and AI wording improvements are welcome, but they must not silently change what the bot can answer, what it must escalate, or what source of truth it uses.

The default quality gate is:

```bash
npm run check:quality
```

Use focused tests while iterating, then run the full gate before handoff.

## Regression Layers

### 1. Intent And Rules Tests

Intent and rules tests protect deterministic behavior:

- New-student flow.
- Pricing.
- Class styles and class recommendations.
- Schedule fallback.
- Medical, billing, refund, account, membership, private-event, lost-item, unknown, and kids/teens guardrails.

When adding an intent keyword or changing response copy, add or update tests that prove the intended intent and guardrail still win.

### 2. Integration Boundary Tests

Integration tests should use mocks by default and prove:

- MINDBODY headers, safe normalization, cache behavior, fallback errors, and booking-link construction.
- OpenAI AI-first allow/block behavior and unsafe-output rejection.
- Email and Google Sheets lead delivery partial-failure behavior.
- Google Sheets and Google Docs interaction logging do not block chat responses.
- Readiness endpoints report non-secret state only.

Live-service tests are useful for smoke validation, but they are not a substitute for deterministic tests.

### 3. Widget Smoke Tests

Widget tests protect the Squarespace embed contract:

- Opens only when clicked.
- Quick replies send messages.
- CTA buttons render.
- Mindbody booking CTAs open externally.
- Enter submits the text box.
- Lead form fields render for lead prompts.

After frontend changes, also test the browser-visible demo at:

```text
http://localhost:3000/demo.html
```

### 4. Evaluation Report

The 100-question evaluation report is the durable manual-review artifact:

```bash
npm run report:chatbot-eval
```

Use it when rules, AI-first prompts, website-derived facts, or guardrails change in a way that needs human preference review.

### 5. Website Source Drift Report

The website-source drift report compares key local public facts against Yoga Loft source pages:

```bash
npm run report:source-drift
```

Use it when pricing, class styles, new-student offers, contact facts, or source links may have changed. It is intentionally explicit rather than part of the default quality gate because it depends on live website availability.

### 6. Production Readiness Smoke

Use these checks before production deploy or after configuration changes:

```bash
curl -s http://localhost:3000/healthz
curl -s http://localhost:3000/api/chatbot-readiness
curl -s http://localhost:3000/api/mindbody/status
curl -s "http://localhost:3000/api/schedule?days=2"
```

Then manually test:

- A schedule question.
- A new-student question.
- A medical limitation question.
- A billing/refund question.
- A lead-capture submission in the intended delivery mode.

## When Output Changes Are Allowed

Output changes are allowed only when intentional and traceable:

- User-requested wording or behavior change.
- Updated public website fact.
- Explicit requirements update.
- Guardrail bug fix.
- New integration behavior with tests and fallback.
- AI-first prompt improvement that preserves deterministic safety baseline.

Output changes are not allowed as incidental side effects of:

- Refactoring route code.
- Renaming helpers.
- Moving data files.
- Adding integration plumbing.
- Formatting UI code.
- Changing tests without updating the matching requirement or decision.

If output changes unexpectedly, stop and classify it as accepted behavior, docs mismatch, or regression before merging.
