# Yoga Loft V2 Technical Architecture

## Purpose

This document tracks the current technical architecture, known risks, and recommended engineering changes for the Yoga Loft V2 chatbot. It is a living implementation tracker, not the business source of truth.

`CHATBOT_REQUIREMENTS_AND_ARCHITECTURE.md` remains the source of truth for business behavior, guardrails, public-fact policy, and approved chatbot requirements. For public studio facts, `yogaloftohio.com` remains the source of record unless an explicit chatbot requirement is more restrictive.

## Current Architecture

- Frontend widget: `public/yoga-loft-chatbot.js` is a vanilla JavaScript Squarespace embed. It injects the chat UI, loads CSS, stores a short session history in `sessionStorage`, sends chat and lead requests to the backend, and logs non-GA4 interaction events.
- Express API: `src/server.ts` creates the app, applies CORS, rate limiting, JSON parsing, static file hosting, health/readiness routes, chat routes, lead routes, schedule routes, and event logging.
- Chatbot decision pipeline: `POST /api/chatbot` sanitizes input, detects intent, builds a deterministic rules response, optionally replaces schedule answers with live MINDBODY output, optionally uses AI-first wording, logs the interaction, and returns the public response.
- Rules and knowledge: deterministic behavior lives mostly in `src/chatbot/rules.ts`, intent keywords in `src/chatbot/intents.ts`, and approved public facts in `src/data/knowledge.ts`.
- AI boundary: `src/chatbot/aiCompare.ts` allows AI-first wording only for safe rule-based intents, blocks high-risk intents, rejects unapproved prices and action claims, and falls back to rules when AI is unavailable or unsafe.
- Integrations: MINDBODY provides live public schedule data and booking deep links; Resend sends lead email; Google Sheets stores leads and review interactions; Google Docs can also receive review logs.
- Logging: local JSONL files in `logs/` are the first write path for interactions, leads, events, and integration delivery errors. Google delivery is best effort.
- Configuration and deployment: environment variables drive credentials, delivery mode, response mode, MINDBODY settings, Google destinations, and Render deployment. Production secrets are not committed.

## Request Flow

```mermaid
flowchart TD
  A["Squarespace page"] --> B["Widget: public/yoga-loft-chatbot.js"]
  B --> C["POST /api/chatbot"]
  C --> D["Sanitize request and conversation metadata"]
  D --> E["Detect intent"]
  E --> F["Build deterministic rules response"]
  F --> G{"Schedule intent?"}
  G -->|Yes| H["MINDBODY live schedule lookup"]
  H --> I{"MINDBODY usable?"}
  I -->|Yes| J["Formatted schedule response and CTAs"]
  I -->|No| K["Rules schedule fallback"]
  G -->|No| L["Rules response"]
  J --> M{"AI-first allowed?"}
  K --> M
  L --> M
  M -->|Yes| N["OpenAI guarded rewrite"]
  M -->|No| O["Deterministic final response"]
  N --> P{"AI response safe?"}
  P -->|Yes| Q["AI final response with original CTAs"]
  P -->|No| O
  O --> R["Append local interaction log"]
  Q --> R
  R --> S["Best-effort Google Sheets and Docs review logging"]
  S --> T["Return public chat response"]
  T --> U{"Lead prompt?"}
  U -->|Yes| V["Widget renders lead form"]
  V --> W["POST /api/chatbot-lead"]
  W --> X["Validate lead and honeypot"]
  X --> Y["Send email and append Google Sheets lead"]
  U -->|No| Z["Conversation continues"]
```

## Recommendation Backlog

| ID | Priority | Status | Recommendation | Rationale | Affected Area | Acceptance Criteria |
| --- | --- | --- | --- | --- | --- | --- |
| A1 | P1 | Proposed | Extract chatbot orchestration from `server.ts` into a service layer. | The chat route currently owns validation, intent, rules, schedule, AI, logging, and response shaping. | Backend API, chatbot flow | Chat route delegates to a service; existing API response shape is unchanged; route and service tests cover rules, AI fallback, schedule fallback, and logging errors. |
| A2 | P1 | Proposed | Convert the large rule switch into more structured rule/data definitions. | Rule growth will make behavior harder to review and safer changes harder to isolate. | Rules engine, knowledge base | Rules have explicit metadata for intent, source, guardrail level, lead prompt, CTA policy, and AI eligibility; current tests continue to pass. |
| A3 | P1 | Proposed | Add timeouts and fallback policy for OpenAI, MINDBODY, Google, and Resend calls. | Slow external services can hold requests open and create a poor user experience. | Integrations, API reliability | Each external call has an explicit timeout; timeout errors are logged; chat falls back to safe rules or schedule links; lead delivery reports partial success when one channel succeeds. |
| A4 | P1 | Proposed | Make interaction and lead logging durable beyond local JSONL files. | Local files on hosted app instances may not survive restarts or scale across instances. | Logging, review workflow | A durable primary or secondary store is selected; failed Google deliveries are retryable or visible; local JSONL remains optional development fallback. |
| A5 | P2 | Proposed | Align deployment env vars with current Google Sheets and MINDBODY config. | Runtime behavior depends on environment variables that must match README, `.env.example`, and Render config. | Deployment, configuration | `render.yaml`, README, and `.env.example` list the same non-secret required vars; real IDs are placeholders unless intentionally public; `/api/chatbot-readiness` reports expected readiness. |
| A6 | P2 | Proposed | Validate MINDBODY deep-link booking CTAs against live behavior. | The chatbot creates sign-up URLs but must not imply it has booked, canceled, waitlisted, authenticated, or taken payment. | MINDBODY schedule, widget CTAs | Live smoke test confirms deep links land in the intended MINDBODY flow; copy clearly says sign up continues in MINDBODY; fallback schedule link remains available. |
| A7 | P2 | Proposed | Replace in-memory rate limiting and schedule cache if scaling beyond one instance. | Process-local maps are acceptable for a small single instance but are not shared across multiple instances. | API protection, schedule cache | A shared cache or rate limiter is chosen before multi-instance deployment; local development behavior remains simple. |
| A8 | P2 | Proposed | Add schema validation for public API payloads. | Chat, lead, and event routes accept public input and should have consistent bounds and error messages. | API validation, security | `/api/chatbot`, `/api/chatbot-lead`, and `/api/chatbot-event` validate request shape, string lengths, metadata size, and allowed fields; invalid payloads return safe 400 responses. |
| A9 | P3 | Proposed | Add a website-source drift check for hard-coded public facts. | Public facts in `knowledge.ts` can drift from the website source of record. | Knowledge base, QA | A script or report compares key website facts against local knowledge; drift is reviewed before release; requirements overrides remain explicit. |

## Operational Notes

### Verification Commands

Run these checks before committing architecture-sensitive changes:

```bash
npm test
npm run build
git diff --check
```

For docs-only changes, `git diff --check` is sufficient unless the document references behavior that was changed in code.

### Production Readiness Checks

- Confirm `/healthz` returns `ok: true`.
- Confirm `/api/chatbot-readiness` reports expected AI, email, Google Sheets, Google Docs, and MINDBODY status without exposing secrets.
- Confirm `/api/mindbody/status` reports configured status and recent success or safe failure details without exposing credentials.
- Test a schedule question and verify schedule facts come from deterministic MINDBODY formatting or the safe schedule fallback.
- Test a lead-capture flow and verify at least one delivery path succeeds in production mode.
- Verify chat responses preserve deterministic guardrails for schedule, medical, refund, billing, membership, account, lost-item, private-event, and unknown-question intents.
- Keep `CHATBOT_REQUIREMENTS_AND_ARCHITECTURE.md` and this file in sync when architecture changes alter business behavior, operational risk, or deployment requirements.
