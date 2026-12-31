import { NextResponse } from "next/server";
import { withWalletAuth } from "@/server/utils/with-auth";
import {
  createInstagramAuthRequest,
  INSTAGRAM_CALLBACK_PATH,
  INSTAGRAM_STATE_COOKIE,
  INSTAGRAM_STATE_MAX_AGE,
  INSTAGRAM_PENDING_COOKIE,
  INSTAGRAM_PENDING_PATH,
} from "@/server/utils/instagram-oauth";

// generated an OAuth state and authorization URL ?
// validated that the req. origin matches the configured HTTPS deployment ?
// stored the encrypted OAuth state in a secure, HTTP-only cookie ?
// redirects the user to instagram's authorization dialog ?
// generated OAuth artifacts ?
// security checks - [(ensure req. origin matches configured redirect origin ?
// prevents misconfiguration attacks where a malicious
// redirect_uri is used)]
// prepared redirect res. ?
// set secure cookies ?
// 1.
// 2.
// 3.

export const GET = withWalletAuth(async (req, session) => {
  try {
    const { url, encryptedState, redirectUrl } = createInstagramAuthRequest(
      session.user.id,
      session.session.id,
    );

    if (new URL(req.url).origin !== redirectUrl.origin) {
      return NextResponse.json(
        { error: "Use the configured HTTPS deployment" },
        { status: 400 },
      );
    }

    const response = NextResponse.redirect(url, 302);

    const cookieOptions = {
      httpOnly: true,
      secure: true,
      sameSite: "lax" as const,
    };

    // 1. stored encrypted state for verification on callback ?
    response.cookies.set(INSTAGRAM_STATE_COOKIE, encryptedState, {
      ...cookieOptions,
      maxAge: INSTAGRAM_STATE_MAX_AGE,
      path: INSTAGRAM_CALLBACK_PATH,
    });

    // 2. marked connection as pending (empty value, immediate expiry on other paths) ?
    response.cookies.set(INSTAGRAM_PENDING_COOKIE, "", {
      ...cookieOptions,
      maxAge: 0,
      path: INSTAGRAM_PENDING_PATH,
    });

    // 3. security Headers ?
    // a. prevented caching of auth res. ?
    response.headers.set("Cache-Control", "no-store");
    // b. prevented leaking URL data ?
    response.headers.set("Referrer-Policy", "no-referrer");

    return response;
  } catch {
    return NextResponse.json(
      { error: "Failed to initialize Instagram OAuth" },
      { status: 500 },
    );
  }
});
