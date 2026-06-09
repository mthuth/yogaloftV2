# Roadmap Status

This document is the current living map for Yoga Loft chatbot product and engineering work. It should be checked before starting new feature work.

## Current Status Summary

The chatbot has moved from scaffolded MVP toward a live integrated assistant.

Current state:

- Squarespace embeddable widget is implemented.
- Express backend handles chat, leads, events, readiness, static widget assets, and schedule endpoints.
- AI-first mode is available for safe intents with deterministic fallback.
- MINDBODY live schedule data powers schedule answers.
- Bookable classes can show direct Mindbody sign-up handoff CTAs.
- Lead capture supports email and Google Sheets delivery paths.
- Local JSONL logging is the first write path; Google Sheets and Google Docs can receive review interactions.
- A one-command quality gate and SDLC docs are established.

## Current / In-Progress Work

| Item | Status | Notes |
| --- | --- | --- |
| Chatbot MVP | Done | Widget, backend, rules, lead capture, logging, deployment docs. |
| Website source-of-record policy | Done | Public facts default to the Yoga Loft website with explicit guardrail overrides. |
| AI-first safe-answer mode | Done | Safe intents can use AI wording; high-risk intents stay deterministic. |
| MINDBODY live schedule | Done | Schedule answers use deterministic live schedule formatting. |
| Mindbody sign-up handoff | Implemented / pending smoke | Direct sign-up CTAs are implemented; production validation remains accepted backlog item `FB-007`. |
| SDLC foundation | Done | Quality gate, CI, PR checklist, regression strategy, feedback backlog, release checklist, and decision log. |

## Next Recommended Work

1. Run local and Render smoke checks for the MINDBODY sign-up handoff.
2. Validate Render environment variables against README and `.env.example`.
3. Add external-service timeouts and consistent fallback handling.
4. Add schema validation for public API payloads.
5. Extract chatbot orchestration from `server.ts`.
6. Build a lightweight internal review surface for chatbot interactions.
7. Add website-source drift checks for hard-coded public facts.

## Known Product Risks

- Public website facts can drift from local knowledge files.
- AI-first output can sound better while accidentally softening guardrails.
- MINDBODY availability and booking links can change independently of the chatbot release.
- Local JSONL logs are not durable on hosted instances.
- Google delivery failures can be missed if not monitored.
- Rules growth can make behavior harder to review unless metadata and tests scale with it.
- A broad PR can mix behavior and process changes unless scope is kept explicit.

## Required Stabilization Before Production Expansion

- Keep `npm run check:quality` passing.
- Confirm `/api/chatbot-readiness` reports expected production services without secrets.
- Confirm `/api/mindbody/status` reports expected non-secret schedule and booking-link readiness.
- Confirm live schedule and Mindbody sign-up handoff behavior in browser.
- Confirm lead delivery reaches at least one configured destination in production mode.
- Keep schedule, medical, refund, billing, account, membership, private-event, lost-item, and unknown guardrails deterministic.
