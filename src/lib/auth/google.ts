const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";

export const GOOGLE_STATE_COOKIE = "google_oauth_state";
export const GOOGLE_VERIFIER_COOKIE = "google_oauth_verifier";

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
  );
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function generateRandomToken(): string {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
}

async function sha256Base64Url(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value)
  );
  return toBase64Url(new Uint8Array(digest));
}

export async function buildGoogleAuthUrl(options: {
  state: string;
  codeVerifier: string;
  redirectUri: string;
}): Promise<string> {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) throw new Error("GOOGLE_CLIENT_ID is not configured");

  const url = new URL(GOOGLE_AUTH_URL);
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", options.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", options.state);
  url.searchParams.set("code_challenge", await sha256Base64Url(options.codeVerifier));
  url.searchParams.set("code_challenge_method", "S256");
  return url.toString();
}

export type GoogleUser = {
  sub: string;
  email: string;
  name: string | null;
  emailVerified: boolean;
};

/**
 * Exchanges an authorization code for tokens and decodes the ID token payload.
 * The ID token comes directly from Google over TLS, so signature validation
 * is not required here.
 */
export async function exchangeGoogleCode(options: {
  code: string;
  codeVerifier: string;
  redirectUri: string;
}): Promise<GoogleUser> {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error("Google OAuth is not configured (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET)");
  }

  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      code: options.code,
      code_verifier: options.codeVerifier,
      grant_type: "authorization_code",
      redirect_uri: options.redirectUri,
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Google token exchange failed (${response.status}): ${detail}`);
  }

  const tokens = (await response.json()) as { id_token?: string };
  if (!tokens.id_token) {
    throw new Error("Google token response is missing id_token");
  }

  const payloadSegment = tokens.id_token.split(".")[1];
  if (!payloadSegment) throw new Error("Malformed Google id_token");

  const normalized = payloadSegment.replace(/-/g, "+").replace(/_/g, "/");
  const payload = JSON.parse(atob(normalized)) as {
    sub?: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
  };

  if (!payload.sub || !payload.email) {
    throw new Error("Google id_token is missing sub/email claims");
  }

  return {
    sub: payload.sub,
    email: payload.email,
    name: payload.name ?? null,
    emailVerified: payload.email_verified ?? false,
  };
}
