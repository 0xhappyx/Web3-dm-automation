import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { withWalletAuth } from "@/server/utils/with-auth";
import { encryptToken } from "@/server/utils/encryption";
import {
  INSTAGRAM_CALLBACK_PATH,
  INSTAGRAM_STATE_COOKIE,
  INSTAGRAM_PENDING_COOKIE,
  INSTAGRAM_PENDING_PATH,
  INSTAGRAM_PENDING_MAX_AGE,
  getInstagramRedirectUri,
  verifyInstagramOAuthState,
  exchangeInstagramCode,
} from "@/server/utils/instagram-oauth";

// defined finalize function ?
// cookies options ?
// cleared OAuth state cookie ?
// cleared the pending connection cookie unless the connection flow still nedds it ?
// response headers ?

function finalize(response: NextResponse, keepPending = false) {
  const options = {
    httpOnly: true,
    secure: true,
    sameSite: "lax" as const,
    maxAge: 0,
  };

  response.cookies.set(INSTAGRAM_STATE_COOKIE, "", {
    ...options,
    path: INSTAGRAM_CALLBACK_PATH,
  });

  if (!keepPending) {
    response.cookies.set(INSTAGRAM_PENDING_COOKIE, "", {
      ...options,
      path: INSTAGRAM_PENDING_PATH,
    });
  }

  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");

  return response;
}



export const GET = withWalletAuth(async (req, session) => {
  try {
    const redirectUri = getInstagramRedirectUri();
    const requestUrl = new URL(req.url);

    if (requestUrl.origin !== redirectUri.origin) {
      return finalize(
        NextResponse.json(
          { error: "Invalid callback origin" },
          { status: 400 },
        ),
      );
    }
  } catch {}
});
