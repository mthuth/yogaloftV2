# Yoga Loft V2 Chatbot

MVP chatbot for [yogaloftohio.com](https://www.yogaloftohio.com). It provides a Squarespace-embeddable widget and a secure Node backend for AI-first answers, deterministic guardrails, lead capture, email notification, Google Sheets append, Google Docs interaction review logging, and internal review logging.

The source of truth for business behavior is `CHATBOT_REQUIREMENTS_AND_ARCHITECTURE.md`.

For public studio facts that are already published on the site, the Yoga Loft website is the source of record unless an explicit chatbot requirement says otherwise. The requirements file is used for guardrails, exclusions, escalation rules, and business decisions that are not safely inferable from the public site.

## MVP Behavior

- AI-first customer replies when `CHATBOT_RESPONSE_MODE=ai_first` and `OPENAI_API_KEY` are configured.
- Deterministic rules still classify intent, provide approved website-derived facts and CTAs, and act as fallback.
- New visitors are guided toward Gentle Yoga, Slow Flow, Deep Stretch, and the $59 New Student Special.
- Live schedule questions use MINDBODY as the source of truth for class times, instructors, and availability.
- Private events, billing, refunds, account/login problems, lost items, contact requests, and unknown questions trigger lead capture.
- Schedule, medical, refund, billing, membership, account, private-event, lost-item, and unknown guardrails remain deterministic even in AI-first mode.
- Optional AI comparison logging is still available in rules mode for internal review.
- The frontend contains no private API keys or backend credentials.

## Local Setup

```bash
npm install
npm run dev
```

Open `http://localhost:3000/demo.html`.

For local AI-first testing, create `.env` from `.env.example`, set `OPENAI_API_KEY`, and keep:

```bash
CHATBOT_RESPONSE_MODE=ai_first
```

If the key is missing, the chatbot falls back to rules and `/api/chatbot-readiness` will show the reason.

## Tests

```bash
npm test
npm run build
npm run check:quality
```

## Smoke Testing

Run a non-mutating smoke check against a local or deployed chatbot base URL:

```bash
CHATBOT_BASE_URL=http://localhost:3000 npm run smoke:chatbot
CHATBOT_BASE_URL=https://chatbot.yogaloftohio.com SMOKE_REQUIRE_LIVE_INTEGRATIONS=true npm run smoke:chatbot
```

The smoke script checks health, readiness, MINDBODY status, schedule lookup, schedule chat, new-student guidance, medical guardrails, and billing/refund handoff behavior. It does not submit leads or change customer accounts.

## Source Drift Report

Run an explicit website-source drift report when pricing, class styles, new-student offers, schedule links, or contact facts may have changed:

```bash
npm run report:source-drift
SOURCE_DRIFT_REPORT_PATH=reports/website-source-drift.md npm run report:source-drift
```

This command fetches Yoga Loft website source pages and compares them with approved local public facts. It is not part of `npm run check:quality` because it depends on live website availability.

## SDLC

This repo uses a lightweight SDLC adapted from the Stock Trading project:

- One local quality gate: `npm run check:quality`.
- CI runs the same quality gate on pushes and PRs.
- PRs use `.github/pull_request_template.md`.
- Review expectations live in [docs/PR_REVIEW_CHECKLIST.md](docs/PR_REVIEW_CHECKLIST.md).
- Regression strategy lives in [docs/REGRESSION_STRATEGY.md](docs/REGRESSION_STRATEGY.md).
- Release checks live in [docs/RELEASE_CHECKLIST.md](docs/RELEASE_CHECKLIST.md).
- Roadmap decisions and feedback are tracked in [docs/ROADMAP_DECISION_LOG.md](docs/ROADMAP_DECISION_LOG.md), [docs/FEEDBACK_BACKLOG.md](docs/FEEDBACK_BACKLOG.md), and [docs/ROADMAP_STATUS.md](docs/ROADMAP_STATUS.md).
- Technical architecture and risk backlog live in [docs/TECHNICAL_ARCHITECTURE.md](docs/TECHNICAL_ARCHITECTURE.md).

## Environment

Copy `.env.example` to `.env` for local development.

Important production variables:

- `ALLOWED_ORIGINS`
- `EXTERNAL_SERVICE_TIMEOUT_MS`
- `REVIEW_ADMIN_ENABLED`
- `REVIEW_ADMIN_USERNAME`
- `REVIEW_ADMIN_PASSWORD`
- `EMAIL_DELIVERY_MODE`
- `EMAIL_PROVIDER`
- `EMAIL_FROM`
- `LEAD_NOTIFICATION_EMAIL`
- `RESEND_API_KEY`
- `GOOGLE_SHEET_ID`
- `GOOGLE_CHATBOT_INTERACTIONS_SHEET_ID`
- `GOOGLE_CHATBOT_INTERACTIONS_SHEET_RANGE`
- `GOOGLE_CHATBOT_DOC_ID`
- `GOOGLE_CLIENT_EMAIL`
- `GOOGLE_PRIVATE_KEY`
- `MINDBODY_API_KEY`
- `MINDBODY_SITE_ID`
- `MINDBODY_API_BASE_URL`
- `MINDBODY_BOOKING_BASE_URL`
- `MINDBODY_BOOKING_SITE_ID`
- `MINDBODY_DEFAULT_LOCATION_ID`
- `MINDBODY_SCHEDULE_CACHE_TTL_SECONDS`
- `MINDBODY_SCHEDULE_LOOKAHEAD_DAYS`
- `MINDBODY_SCHEDULE_MAX_RESULTS`
- `SCHEDULE_BOOK_URL`
- `CHATBOT_RESPONSE_MODE`
- `AI_COMPARE_ENABLED`
- `OPENAI_API_KEY`
- `OPENAI_MODEL`

Email defaults to dry-run mode in development. Google Sheets writes are skipped until the sheet ID and service account credentials are configured. Interaction logging to Google Sheets is skipped until `GOOGLE_CHATBOT_INTERACTIONS_SHEET_ID` or `GOOGLE_SHEET_ID` and the same service account credentials are configured. Google Docs interaction logging is skipped until `GOOGLE_CHATBOT_DOC_ID` and service account credentials are configured.

To track chatbot interactions in the review Google Sheet:

1. Create a tab named `Chatbot Interactions`.
2. Share the spreadsheet with the service account email from `GOOGLE_CLIENT_EMAIL` or `GOOGLE_SERVICE_ACCOUNT_JSON`.
3. Set `GOOGLE_CHATBOT_INTERACTIONS_SHEET_ID` to the spreadsheet ID.
4. Confirm `/api/chatbot-readiness` reports `googleSheets.hasInteractionSheetId: true`.

Optional Google Doc logging is still supported. For that path, share a Google Doc with the service account and set `GOOGLE_CHATBOT_DOC_ID`.

MINDBODY schedule lookup uses backend-only credentials. Schedule data is cached briefly; the default TTL is 60 seconds. Bookable class CTAs are deep links into Mindbody's cart/sign-up flow; the chatbot does not book, cancel, waitlist, authenticate, or take payment.

`CHATBOT_RESPONSE_MODE` supports:

- `ai_first`: use OpenAI for safe user-facing answers, biased toward the website-derived knowledge base, with deterministic fallback.
- `rules`: use deterministic rules for user-facing answers; optionally log AI comparison output when `AI_COMPARE_ENABLED=true`.

## API

### `POST /api/chatbot`

Request:

```json
{
  "message": "I am new. Where should I start?",
  "conversationId": "abc123",
  "pageUrl": "https://www.yogaloftohio.com/new-students"
}
```

Response:

```json
{
  "reply": "Welcome...",
  "intent": "NEW_STUDENT",
  "source": "rules",
  "confidence": 0.95,
  "cta": [
    {
      "label": "View New Student Special",
      "url": "https://www.yogaloftohio.com/pricing"
    }
  ]
}
```

### `POST /api/chatbot-lead`

Submits a lead to email and Google Sheets.

### `POST /api/chatbot-event`

Logs internal chatbot events. MVP does not send GA4 events.

### `GET /api/mindbody/status`

Returns non-secret MINDBODY readiness and cache settings. It reports whether API key and site ID are present, but never returns credential values.

### `GET /api/schedule`

Returns normalized live schedule data for smoke testing and future UI reuse.

Query parameters:

- `start`: optional `YYYY-MM-DD`
- `days`: optional day count, capped at 14

### `GET /api/chatbot-readiness`

Returns non-secret delivery readiness for email, Google Sheets, Google Docs interaction logging, AI, and MINDBODY. This is useful before testing real lead delivery because local development defaults to email dry-run mode and skipped Google writes until credentials are configured.

The readiness response also reports AI response mode, model, whether an OpenAI key is loaded, and whether AI-first is ready.

## Internal Review

Set `REVIEW_ADMIN_ENABLED=true`, `REVIEW_ADMIN_USERNAME`, and `REVIEW_ADMIN_PASSWORD` to enable the internal interaction review surface at `/internal/review`. The review API reads local JSONL interaction logs, appends reviewer status changes to `logs/chatbot-interaction-reviews.jsonl`, and is protected with Basic Auth. Leave it disabled unless the deployment is intended to expose the internal reviewer UI.

## Squarespace Embed

Paste this into Squarespace footer code injection after the backend is deployed:

```html
<script>
  window.YOGA_LOFT_CHATBOT_API_URL = "https://chatbot.yogaloftohio.com";
</script>
<script src="https://chatbot.yogaloftohio.com/yoga-loft-chatbot.js" defer></script>
```

The script injects its CSS automatically.

## Render Deployment

The repo includes `render.yaml`. Configure production secrets in Render environment variables. Do not commit `.env`.

## Future Work

- TODO: Add MINDBODY customer verification for account-specific actions.
- TODO: Add approved AI response categories after review data supports it.
- TODO: Add admin review UI for chatbot interactions.
- TODO: Add V3 branded PDF schedule generation.
