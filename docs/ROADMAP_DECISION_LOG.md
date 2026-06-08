# Roadmap Decision Log

This log records product and engineering decisions that should guide future branches. It is documentation-only and does not change application behavior.

## Decisions

### RD-001 - Website Is The Public-Fact Source Of Record

Decision: Public studio facts should come from `yogaloftohio.com` unless `CHATBOT_REQUIREMENTS_AND_ARCHITECTURE.md` has a stricter chatbot guardrail.

Rationale: The website is what customers see and what the business maintains. The requirements document exists to add guardrails, not to fork public facts.

Implications:

- Class-style, pricing, contact, and public page-link changes need website-source review.
- Requirements overrides must be explicit.
- Website drift should become a QA/backlog item.

### RD-002 - Schedule Facts Come From MINDBODY

Decision: Live class times, instructors, availability, and open spots must come from deterministic MINDBODY data and formatting.

Rationale: AI-written schedule facts can be confidently wrong. MINDBODY is the source of truth for live schedule data.

Implications:

- AI-first mode must not override schedule answers.
- MINDBODY unavailable states fall back to the live schedule link.
- Schedule answers should preserve exact availability labels from normalized data.

### RD-003 - Mindbody Sign-Up Is A Handoff

Decision: The chatbot may provide direct Mindbody sign-up links for bookable classes, but it must not claim that it booked, canceled, waitlisted, authenticated, or took payment.

Rationale: The safe boundary is helping the visitor reach the correct Mindbody flow. Account and payment actions stay inside Mindbody.

Implications:

- CTA copy should say `Sign Up`, not `Booked`.
- The schedule fallback CTA remains available.
- Tests should prove booking CTAs point to Mindbody and open externally.

### RD-004 - AI-First Is Allowed Only Inside Guardrails

Decision: AI-first wording may improve safe answers, but deterministic intent detection and rules remain the safety baseline.

Rationale: The bot should feel helpful without inventing prices, schedules, policies, medical advice, promotions, or account actions.

Implications:

- High-risk intents remain blocked from AI-first.
- Unsafe AI output is rejected.
- Logs preserve rules response, AI response, final response, and source for review.

### RD-005 - Feedback Becomes Backlog Before Issues

Decision: User testing feedback should first be captured in `docs/FEEDBACK_BACKLOG.md` and roadmap decisions before creating GitHub issues.

Rationale: The product is still changing quickly. Docs-first backlog keeps review lightweight and avoids premature ticket overhead.

Implications:

- Dictated feedback through ChatGPT is valid SDLC input.
- Backlog items need acceptance criteria before implementation.
- GitHub issues can be introduced later for recurring or independently tracked work.
