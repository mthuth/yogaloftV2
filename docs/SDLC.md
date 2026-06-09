# Yoga Loft Chatbot SDLC

This repo uses a lightweight SDLC modeled after the stronger process in the Stock Trading project: small scoped branches, one quality gate, explicit guardrail review, and durable feedback docs.

## Source Of Truth

- Public studio facts: `yogaloftohio.com`, unless a stricter chatbot rule overrides them.
- Chatbot guardrails and business behavior: `CHATBOT_REQUIREMENTS_AND_ARCHITECTURE.md`.
- Engineering architecture and risk backlog: `docs/TECHNICAL_ARCHITECTURE.md`.
- Product decisions: `docs/ROADMAP_DECISION_LOG.md`.
- User feedback and review findings: `docs/FEEDBACK_BACKLOG.md`.
- Current roadmap state: `docs/ROADMAP_STATUS.md`.

## Branch Flow

1. Start from the latest intended base branch.
2. Create a scoped branch named `codex/<short-description>`.
3. Keep unrelated behavior, docs, and infrastructure changes out of the same branch unless the PR explicitly explains why they belong together.
4. Run the quality gate before handoff:

```bash
npm run check:quality
```

5. Open a draft PR by default.
6. In the PR body, call out behavior changes, guardrail impact, live-service validation, and any checks that could not be run.

## Change Types

### Docs-Only

Examples: SDLC docs, roadmap decisions, feedback backlog, requirements updates.

Required checks:

```bash
git diff --check
```

Run the full quality gate when docs claim behavior that changed in code.

### Chatbot Behavior

Examples: rules responses, AI-first eligibility, intent detection, CTAs, lead prompts.

Required checks:

```bash
npm run check:quality
```

Also test at least one representative browser/widget flow when UI behavior changes.

### Integration Or Delivery

Examples: MINDBODY, OpenAI, Resend, Google Sheets, Google Docs, Render config.

Required checks:

```bash
npm run check:quality
```

When credentials are available locally, run a live smoke test and clearly separate live-service validation from local code validation.

### Production Deploy

Before deploy:

- `/healthz` returns `ok: true`.
- `/api/chatbot-readiness` reports expected configured services without exposing secrets.
- `/api/mindbody/status` reports expected non-secret status and no credential values.
- A schedule question returns deterministic MINDBODY output or the safe schedule fallback.
- A lead-capture flow reaches at least one intended delivery path in production mode.
- The release checklist in `docs/RELEASE_CHECKLIST.md` is completed for the target environment.

## Guardrail Rules

Every PR must preserve these boundaries unless the requirements document is intentionally updated in the same branch:

- The chatbot must not provide medical advice.
- The chatbot must not approve refunds, billing changes, membership cancellation, account changes, or private-event pricing.
- Schedule facts must come from deterministic MINDBODY formatting, not AI-written live facts.
- Mindbody `Sign Up` CTAs are handoffs only; the chatbot must not claim that a class has been booked.
- AI-first responses must stay inside approved public facts and deterministic safety baselines.
- Frontend code must not contain API keys, service credentials, private logic, or account-specific data.

## Feedback Loop

After each review or test session:

1. Capture concrete observations in `docs/FEEDBACK_BACKLOG.md`.
2. Add durable product decisions to `docs/ROADMAP_DECISION_LOG.md`.
3. Update `docs/ROADMAP_STATUS.md` when an item moves from proposed to active or done.
4. Add or update tests before relying on the behavior in production.
