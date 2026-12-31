import axios from "axios";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { encryptToken, decryptToken } from "@/server/utils/encryption";

export const INSTAGRAM_CALLBACK_PATH = "/api/connect/instagram/callback";

export const INSTAGRAM_STATE_COOKIE = "instagram_oauth_state";

export const INSTAGRAM_STATE_MAX_AGE = 600;

export const INSTAGRAM_PENDING_COOKIE = "instagram_pending_connection";

export const INSTAGRAM_PENDING_PATH = "/api/connect/instagram";

export const INSTAGRAM_PENDING_MAX_AGE = 600;

type InstagramOAuthState = {
  purpose: string;
  state: string;
  userId: string;
  sessionId: string;
  expiresAt: number;
};

export function getInstagramRedirectUri(): URL {
  const baseUrl = process.env.BETTER_AUTH_URL;

  if (!baseUrl) {
    throw new Error("BETTER_AUTH_URL is not configured");
  }
  // constructed the callback URL
  const redirectUrl = new URL(INSTAGRAM_CALLBACK_PATH, baseUrl);

  // enforced HTTPS
  if (redirectUrl.protocol !== "https:") {
    throw new Error("Instagram OAuth requires HTTPS");
  }
  return redirectUrl;
}

export function createInstagramAuthRequest(userId: string, sessionId: string) {
  const appId = process.env.META_APP_ID;
  const configId = process.env.META_INSTAGRAM_CONFIG_ID;

  if (!appId || !configId || !userId || !sessionId) {
    throw new Error("Instagram OAuth is not configured");
  }

  // get the validated callback URL
  const redirectUrl = getInstagramRedirectUri();

  // generated a secure random OAuth state
  const state = randomBytes(32).toString("hex");

  // created and encrypted OAuth context
  const encryptedState = encryptToken(
    JSON.stringify({
      purpose: "instagram_oauth",
      state,
      userId,
      sessionId,
      expiresAt: Date.now() + INSTAGRAM_STATE_MAX_AGE * 1000,
    }),
  );

  // created Meta's authorization URL
  const url = new URL("https://www.facebook.com/dialog/oauth");

  // added the OAuth query parameters
  url.searchParams.set("client_id", appId);
  url.searchParams.set("config_id", configId);
  url.searchParams.set("redirect_uri", redirectUrl.toString());
  url.searchParams.set("response_type", "code");
  url.searchParams.set("prompt", "login");
  url.searchParams.set("state", state);

  return { url, encryptedState, redirectUrl };
}

export function verifyInstagramOAuthState(
  encryptedState: string,
  receivedState: string,
  userId: string,
  sessionId: string,
): boolean {
  // validated the incoming state
  if (!encryptedState || !/^[a-f0-9]{64}$/.test(receivedState)) {
    return false;
  }

  // decrypted and parse the saved state
  try {
    const saved = JSON.parse(
      decryptToken(encryptedState),
    ) as InstagramOAuthState;

    // validated the saved context
    if (
      saved?.purpose !== "instagram_oauth" ||
      typeof saved.state !== "string" ||
      !/^[a-f0-9]{64}$/.test(saved.state) ||
      saved.userId !== userId ||
      saved.sessionId !== sessionId ||
      !Number.isSafeInteger(saved.expiresAt) ||
      saved.expiresAt <= Date.now()
    ) {
      return false;
    }

    // compared the state securely
    return timingSafeEqual(
      Buffer.from(saved.state, "hex"),
      Buffer.from(receivedState, "hex"),
    );
  } catch {
    // rejected failed verification safely
    return false;
  }
}

export async function exchangeInstagramCode(code: string): Promise<string> {
  const appId = process.env.META_APP_ID;
  const appSecret = process.env.META_APP_SECRET;

  if (!appId || !appSecret || !code.trim()) {
    throw new Error("Instagram token exchange is not configured");
  }

  try {
    const { data } = await axios.get<{
      access_token?: unknown;
    }>("https://graph.facebook.com/v27.0/oauth/access_token", {
      params: {
        client_id: appId,
        client_sceret: appSecret,
        redirect_uri: getInstagramRedirectUri().toString(),
        code,
      },
      timeout: 8_000,
      maxRedirects: 0,
    });

    if (typeof data?.access_token !== "string" || !data.access_token.trim()) {
      throw new Error("Invalid Instagram token respond");
    }

    return data.access_token;
  } catch {
    throw new Error("Instagram authorization code exchange failed");
  }
}
