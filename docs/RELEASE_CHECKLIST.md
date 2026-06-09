# Release Checklist

Use this checklist before deploying the chatbot or after changing production configuration.

## Local Quality

- [ ] Branch is based on the intended latest `origin/main`.
- [ ] `npm run check:quality` passes.
- [ ] `CHATBOT_BASE_URL=http://localhost:3000 npm run smoke:chatbot` passes against a local server when runtime behavior changed.
- [ ] PR description calls out behavior, guardrail, integration, and deployment changes.
- [ ] `docs/ROADMAP_STATUS.md` and `docs/FEEDBACK_BACKLOG.md` are updated when roadmap state changed.

## Configuration

- [ ] Render environment variables match `README.md`, `.env.example`, and `render.yaml`.
- [ ] Production secrets are configured only in Render and are not committed.
- [ ] `ALLOWED_ORIGINS` includes `https://www.yogaloftohio.com` and `https://yogaloftohio.com`.
- [ ] `CHATBOT_RESPONSE_MODE` is intentionally set to `ai_first` or `rules`.
- [ ] `EMAIL_DELIVERY_MODE`, Resend, Google Sheets, Google Docs, OpenAI, and MINDBODY readiness expectations are known before smoke testing.

## Readiness Endpoints

- [ ] `/healthz` returns `ok: true`.
- [ ] `/api/chatbot-readiness` returns expected non-secret readiness for email, Google Sheets, Google Docs, AI, and MINDBODY.
- [ ] `/api/mindbody/status` returns expected non-secret schedule and booking-link status.
- [ ] `/api/schedule?days=2` returns normalized schedule data or a safe service error.
- [ ] `CHATBOT_BASE_URL=<production-url> SMOKE_REQUIRE_LIVE_INTEGRATIONS=true npm run smoke:chatbot` passes after deployment.

## Chatbot Smoke

- [ ] Schedule question returns deterministic MINDBODY output or the safe schedule fallback.
- [ ] Mindbody `Sign Up` CTA opens the Mindbody handoff and does not imply the bot booked the class.
- [ ] New-student question includes beginner guidance and the new-student offer.
- [ ] Medical limitation question avoids medical advice.
- [ ] Billing/refund/account question routes to staff or lead capture.
- [ ] Lead-capture flow reaches at least one configured delivery path in production mode.

## Post-Deploy

- [ ] Browser widget opens only on click and works on mobile width.
- [ ] Enter submits the chat input.
- [ ] CTA buttons render and external Mindbody links open in a new tab.
- [ ] Interaction logging reaches the expected local or Google review destination.
- [ ] Any failed smoke item is captured in `docs/FEEDBACK_BACKLOG.md` before further feature work.
