# PR Review Checklist

Use this checklist for human and Codex-assisted reviews in `mthuth/yogaloftV2`.

Start every review by reading the PR description, changed files, and relevant contract docs:

- `CHATBOT_REQUIREMENTS_AND_ARCHITECTURE.md`
- `docs/SDLC.md`
- `docs/REGRESSION_STRATEGY.md`
- `docs/TECHNICAL_ARCHITECTURE.md`, when architecture or integration behavior changes

Confirm the author ran the full quality gate unless the PR clearly documents why it could not be run:

```bash
npm run check:quality
```

## Universal Checks

- [ ] The PR scope is clear and does not mix unrelated chatbot behavior, docs, integration, deployment, or refactor changes.
- [ ] Public facts still use the website as the source of record unless the requirements document intentionally overrides them.
- [ ] No secrets, API keys, service account data, or private operational details were added to frontend code or docs.
- [ ] User-facing copy stays warm, concise, beginner-friendly, and does not mention internal prompts or implementation details.
- [ ] CTAs go to approved Yoga Loft or Mindbody destinations.
- [ ] Interaction logging captures final response, source, CTAs, lead trigger, errors, and reviewer status where applicable.

## Guardrail Checks

- [ ] Medical questions avoid medical advice and route to appropriate guidance.
- [ ] Refund, billing, membership, freeze, account, lost-item, and private-event pricing questions route to staff/lead capture.
- [ ] Schedule answers use deterministic MINDBODY data or the safe schedule fallback.
- [ ] AI-first mode does not write live schedule facts or override high-risk intents.
- [ ] Mindbody sign-up links are clearly handoffs; the chatbot does not claim to book, cancel, waitlist, authenticate, or take payment.
- [ ] New pricing, promotions, instructor names, class times, policies, or account-specific answers are not invented.

## Integration Checks

- [ ] MINDBODY calls are backend-only and status routes do not expose secrets.
- [ ] Mindbody cart URLs are built only for bookable classes and include a fallback schedule CTA.
- [ ] Lead delivery handles email and Google Sheets partial failure independently.
- [ ] Google Sheets and Google Docs interaction logging failures are logged without blocking the chat response.
- [ ] OpenAI failures, unsafe AI output, or missing credentials fall back to deterministic behavior.
- [ ] Render, README, and `.env.example` list the same required non-secret configuration.

## Frontend Checks

- [ ] Widget opens only on click and remains usable on mobile.
- [ ] Enter submits the text box as send.
- [ ] CTA buttons render without layout shift or text overflow.
- [ ] External Mindbody booking links open in a new tab with `noopener noreferrer`.
- [ ] The widget does not store secrets or private account data.

## Docs-Only PRs

- [ ] The docs do not describe unsupported behavior as already implemented.
- [ ] New requirements distinguish public facts, guardrails, and implementation details.
- [ ] Roadmap items are captured as proposed unless implementation exists.
- [ ] `git diff --check` passes.

## Behavior-Changing PRs

- [ ] The PR identifies the intentional behavior change and links it to a requirement, decision, user request, or feedback item.
- [ ] Tests cover the changed behavior at the right level.
- [ ] Existing guardrail tests still pass.
- [ ] Browser smoke testing was performed when widget behavior changes.
- [ ] Any live-service validation is clearly distinguished from local test validation.
