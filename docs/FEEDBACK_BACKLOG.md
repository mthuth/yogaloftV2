# Feedback Backlog

This backlog converts testing notes, review findings, and user feedback into scoped product work. It is documentation-only and does not change application behavior.

## Status Values

- `proposed`: Captured but not yet scoped for implementation.
- `accepted`: Ready to break into a branch or PR.
- `in_progress`: Active branch or PR exists.
- `done`: Implemented and validated.
- `deferred`: Valid, but intentionally delayed.

## Current Items

| ID | Title | Status | Lane | Source | Desired outcome |
| --- | --- | --- | --- | --- | --- |
| `FB-001` | Extract chatbot orchestration from `server.ts` | proposed | Architecture | Technical architecture review | Chat route delegates to a service layer without changing public API shape. |
| `FB-002` | Make rules more data-driven and reviewable | proposed | Rules / guardrails | Technical architecture review | Rules have metadata for source, risk level, CTA policy, lead behavior, and AI eligibility. |
| `FB-003` | Add external-service timeouts | proposed | Reliability | Technical architecture review | OpenAI, MINDBODY, Resend, Google Sheets, and Google Docs calls have explicit timeouts and safe fallback behavior. |
| `FB-004` | Improve durable interaction logging | proposed | Review workflow | Technical architecture review | Failed Google deliveries are visible and retryable or otherwise reviewable beyond local JSONL files. |
| `FB-005` | Add schema validation for public API payloads | proposed | Security / API | Technical architecture review | Chat, lead, and event routes validate payload shape, length, metadata size, and allowed fields consistently. |
| `FB-006` | Add website-source drift checks | proposed | QA / knowledge | User source-of-record decision | A report flags local knowledge that may differ from public website facts. |
| `FB-007` | Validate Mindbody sign-up links after deployment | accepted | Schedule / booking handoff | Live schedule integration | Production smoke confirms sign-up CTAs land in Mindbody and the bot does not imply final booking. |
| `FB-008` | Build a lightweight admin/review surface | proposed | Review workflow | Chatbot evaluation workflow | Human reviewers can inspect logs, compare AI/rules answers, and mark follow-up actions. |
| `FB-009` | Formalize release checklist | accepted | SDLC | Stock Trading SDLC adaptation | Every release has quality gate, readiness, live smoke, and guardrail review steps. |

## Intake Rules

- Capture exact user phrasing when feedback concerns chatbot wording.
- Link feedback to an observed question, endpoint, browser test, or log entry when possible.
- Do not implement large feedback items directly from this file; split them into scoped branches first.
- Keep guardrail and source-of-truth changes traceable to a requirement or roadmap decision.
