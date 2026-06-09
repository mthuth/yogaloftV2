import { timingSafeEqual } from "node:crypto";
import express, { type NextFunction, type Request, type Response } from "express";
import { appendInteractionReview, isReviewerStatus, listReviewInteractions } from "../review/reviewStore.js";
import type { ChatIntent, ResponseSource } from "../types.js";

function isReviewEnabled(): boolean {
  return process.env.REVIEW_ADMIN_ENABLED === "true";
}

function safeEquals(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);

  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

function getBasicCredentials(header: string | undefined): { username: string; password: string } | null {
  if (!header?.startsWith("Basic ")) {
    return null;
  }

  const decoded = Buffer.from(header.slice("Basic ".length), "base64").toString("utf8");
  const separator = decoded.indexOf(":");

  if (separator === -1) {
    return null;
  }

  return {
    username: decoded.slice(0, separator),
    password: decoded.slice(separator + 1)
  };
}

function sendNotFound(res: Response): void {
  res.status(404).send("Not found");
}

function requireReviewAuth(req: Request, res: Response, next: NextFunction): void {
  if (!isReviewEnabled()) {
    sendNotFound(res);
    return;
  }

  const expectedUsername = process.env.REVIEW_ADMIN_USERNAME;
  const expectedPassword = process.env.REVIEW_ADMIN_PASSWORD;

  if (!expectedUsername || !expectedPassword) {
    res.status(503).json({
      error: "Review admin credentials are not configured."
    });
    return;
  }

  const credentials = getBasicCredentials(req.headers.authorization);
  const valid = credentials
    && safeEquals(credentials.username, expectedUsername)
    && safeEquals(credentials.password, expectedPassword);

  if (!valid) {
    res.setHeader("WWW-Authenticate", "Basic realm=\"Yoga Loft Review\"");
    res.status(401).send("Authentication required");
    return;
  }

  next();
}

function renderReviewPage(): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Yoga Loft Chatbot Review</title>
  <style>
    body { font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; margin: 0; color: #1f2933; background: #f6f7f9; }
    main { max-width: 1180px; margin: 0 auto; padding: 24px; }
    h1 { font-size: 24px; margin: 0 0 16px; }
    .toolbar { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 16px; }
    input, select, textarea, button { font: inherit; }
    select, input, textarea { border: 1px solid #ccd3dc; border-radius: 6px; padding: 8px; background: white; }
    button { border: 0; border-radius: 6px; padding: 8px 10px; background: #285e61; color: white; cursor: pointer; }
    table { width: 100%; border-collapse: collapse; background: white; border: 1px solid #d9dee7; }
    th, td { border-bottom: 1px solid #e6eaf0; padding: 8px; text-align: left; vertical-align: top; font-size: 13px; }
    th { background: #edf1f5; font-weight: 700; }
    textarea { width: 220px; min-height: 52px; }
    .message { max-width: 280px; white-space: pre-wrap; }
    .muted { color: #627080; }
  </style>
</head>
<body>
  <main>
    <h1>Yoga Loft Chatbot Review</h1>
    <div class="toolbar">
      <select id="status">
        <option value="">Any status</option>
        <option value="unreviewed">Unreviewed</option>
        <option value="approved_rule">Approved rule</option>
        <option value="prefer_ai">Prefer AI</option>
        <option value="needs_new_rule">Needs new rule</option>
        <option value="needs_human_handoff">Needs human handoff</option>
      </select>
      <input id="intent" placeholder="Intent">
      <input id="source" placeholder="Source">
      <button id="refresh">Refresh</button>
    </div>
    <div id="statusLine" class="muted">Loading...</div>
    <table>
      <thead>
        <tr>
          <th>Created</th>
          <th>Intent</th>
          <th>Source</th>
          <th>User</th>
          <th>Final Response</th>
          <th>Rule / AI</th>
          <th>CTA / Lead</th>
          <th>Review</th>
        </tr>
      </thead>
      <tbody id="rows"></tbody>
    </table>
  </main>
  <script>
    const rows = document.getElementById("rows");
    const statusLine = document.getElementById("statusLine");
    const fields = ["status", "intent", "source"].map((id) => document.getElementById(id));

    function text(value) {
      return String(value || "");
    }

    async function saveReview(id, row) {
      const reviewerStatus = row.querySelector(".review-status").value;
      const reviewerNotes = row.querySelector(".review-notes").value;
      const response = await fetch("/api/internal/review/interactions/" + encodeURIComponent(id), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewerStatus, reviewerNotes })
      });
      if (!response.ok) {
        alert("Review update failed");
      }
      await load();
    }

    function render(items) {
      rows.innerHTML = "";
      for (const item of items) {
        const row = document.createElement("tr");
        row.innerHTML = [
          "<td>" + text(item.created_at) + "</td>",
          "<td>" + text(item.detected_intent) + "<br><span class='muted'>" + text(item.confidence) + "</span></td>",
          "<td>" + text(item.response_source) + "</td>",
          "<td class='message'></td>",
          "<td class='message'></td>",
          "<td class='message'></td>",
          "<td class='message'></td>",
          "<td><select class='review-status'><option value='unreviewed'>Unreviewed</option><option value='approved_rule'>Approved rule</option><option value='prefer_ai'>Prefer AI</option><option value='needs_new_rule'>Needs new rule</option><option value='needs_human_handoff'>Needs human handoff</option></select><br><textarea class='review-notes'></textarea><br><button class='save'>Save</button></td>"
        ].join("");
        row.children[3].textContent = item.user_message;
        row.children[4].textContent = item.final_response;
        row.children[5].textContent = "Rule: " + text(item.rule_response) + "\\n\\nAI: " + text(item.ai_response) + (item.error ? "\\n\\nError: " + item.error : "");
        row.children[6].textContent = "CTAs: " + (item.cta_labels || []).join(", ") + "\\nLead: " + (item.lead_triggered ? text(item.lead_type) : "No");
        row.querySelector(".review-status").value = item.reviewer_status;
        row.querySelector(".review-notes").value = item.reviewer_notes || "";
        row.querySelector(".save").addEventListener("click", () => saveReview(item.interaction_id, row));
        rows.appendChild(row);
      }
    }

    async function load() {
      const params = new URLSearchParams({ limit: "50" });
      if (fields[0].value) params.set("status", fields[0].value);
      if (fields[1].value) params.set("intent", fields[1].value);
      if (fields[2].value) params.set("source", fields[2].value);
      const response = await fetch("/api/internal/review/interactions?" + params.toString());
      const payload = await response.json();
      if (!response.ok) {
        statusLine.textContent = payload.error || "Unable to load interactions.";
        return;
      }
      statusLine.textContent = "Showing " + payload.interactions.length + " interaction(s).";
      render(payload.interactions);
    }

    document.getElementById("refresh").addEventListener("click", load);
    load();
  </script>
</body>
</html>`;
}

export function registerInternalReviewRoutes(app: express.Express): void {
  app.get("/internal/review", requireReviewAuth, (_req, res) => {
    res.type("html").send(renderReviewPage());
  });

  app.get("/api/internal/review/interactions", requireReviewAuth, async (req, res) => {
    const status = typeof req.query.status === "string" && isReviewerStatus(req.query.status) ? req.query.status : undefined;
    const intent = typeof req.query.intent === "string" && req.query.intent ? req.query.intent as ChatIntent : undefined;
    const source = typeof req.query.source === "string" && req.query.source ? req.query.source as ResponseSource : undefined;
    const limit = typeof req.query.limit === "string" ? Number(req.query.limit) : undefined;
    const interactions = await listReviewInteractions({ status, intent, source, limit });

    res.json({
      success: true,
      interactions
    });
  });

  app.patch("/api/internal/review/interactions/:interactionId", requireReviewAuth, async (req, res) => {
    const interactionId = req.params.interactionId.trim().slice(0, 100);
    const reviewerStatus = req.body?.reviewerStatus;
    const reviewerNotes = typeof req.body?.reviewerNotes === "string" ? req.body.reviewerNotes.trim().slice(0, 2000) : "";

    if (!interactionId || !isReviewerStatus(reviewerStatus)) {
      res.status(400).json({
        error: "Review validation failed.",
        errors: ["interactionId and valid reviewerStatus are required."]
      });
      return;
    }

    const review = await appendInteractionReview({
      interactionId,
      reviewerStatus,
      reviewerNotes
    });

    res.json({
      success: true,
      review
    });
  });
}
