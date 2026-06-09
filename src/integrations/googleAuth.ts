import { createSign } from "node:crypto";
import { fetchWithTimeout } from "./http.js";

export interface GoogleServiceAccountConfig {
  clientEmail: string;
  privateKey: string;
}

function base64UrlJson(payload: unknown): string {
  return Buffer.from(JSON.stringify(payload)).toString("base64url");
}

export function getGoogleServiceAccountConfig(): GoogleServiceAccountConfig | null {
  if (process.env.GOOGLE_SERVICE_ACCOUNT_JSON) {
    try {
      const parsed = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON) as { client_email?: string; private_key?: string };

      if (parsed.client_email && parsed.private_key) {
        return {
          clientEmail: parsed.client_email,
          privateKey: parsed.private_key
        };
      }
    } catch {
      return null;
    }
  }

  if (process.env.GOOGLE_CLIENT_EMAIL && process.env.GOOGLE_PRIVATE_KEY) {
    return {
      clientEmail: process.env.GOOGLE_CLIENT_EMAIL,
      privateKey: process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, "\n")
    };
  }

  return null;
}

export async function getGoogleAccessToken(config: GoogleServiceAccountConfig, scopes: string[]): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlJson({ alg: "RS256", typ: "JWT" });
  const claim = base64UrlJson({
    iss: config.clientEmail,
    scope: scopes.join(" "),
    aud: "https://oauth2.googleapis.com/token",
    exp: now + 3600,
    iat: now
  });
  const unsignedToken = `${header}.${claim}`;
  const signer = createSign("RSA-SHA256");
  signer.update(unsignedToken);
  signer.end();
  const signature = signer.sign(config.privateKey).toString("base64url");

  const response = await fetchWithTimeout("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${unsignedToken}.${signature}`
    })
  }, "Google OAuth");

  const payload = await response.json().catch(() => ({}));

  if (!response.ok || typeof payload.access_token !== "string") {
    throw new Error(payload?.error_description || payload?.error || "Google token request failed.");
  }

  return payload.access_token;
}
