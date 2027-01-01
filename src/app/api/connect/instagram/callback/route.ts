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

// handeled Meta's insta OAuth callback after verifying the user's wallet authentication ?
// generated the expected callback URL and read the incoming req. URL?
// Make sure that the callback request comes from the expected application origin ?
// read the OAuth state the authorization code returned by Meta ?
// read the encrypted OAuth state stored in the browser cookie?
// verified the OAuth state against the authenticated user and session?
// rejected the callback if the OAuth state is invalid or expired?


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

    const params = requestUrl.searchParams;
    const state = params.get("state") ?? "";
    const code = params.get("code");

    const cookieStore = await cookies();
    const encryptedState = cookieStore.get(INSTAGRAM_STATE_COOKIE)?.value ?? "";

    const isValid = verifyInstagramOAuthState(
      encryptedState,
      state,
      session.user.id,
      session.session.id,
    );

    if (!isValid) {
      return finalize(
        NextResponse.json(
          { error: "Invalid or expired OAuth state" },
          { status: 403 },
        ),
      );
    }
  } catch {}
});
