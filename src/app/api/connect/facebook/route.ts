import { NextResponse } from "next/server";
import { withAuth, withWalletAuth } from "@/server/utils/with-auth";
import { prisma } from "@/server/prisma";
import { unsubscribeFacebookPage } from "@/server/social/facebook";
import {
  createFacebookAuthRequest,
  FACEBOOK_CALLBACK_PATH,
  FACEBOOK_STATE_COOKIE,
  FACEBOOK_STATE_MAX_AGE,
} from "@/server/utils/facebook-oauth";

export const GET = withWalletAuth(async (req, session) => {
  try {
    const { url, encryptedState, redirectUrl } = createFacebookAuthRequest(
      session.user.id,
      session.session.id,
    );

    // Validate the request origin
    if (new URL(req.url).origin !== redirectUrl.origin) {
      return NextResponse.json(
        { error: "Use the configured HTTPS deployment" },
        { status: 400 },
      );
    }

    // Redirecting user to the facebook
    const response = NextResponse.redirect(url, 302);

    // Setting the encrypted state cookie
    response.cookies.set(FACEBOOK_STATE_COOKIE, encryptedState, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      maxAge: FACEBOOK_STATE_MAX_AGE,
      path: FACEBOOK_CALLBACK_PATH,
    });

    response.headers.set("Cache-Control", "no-store");

    return response;
  } catch {
    return NextResponse.json(
      { error: "Failed to initialize Facebook OAuth" },
      { status: 500 },
    );
  }
});

// retrieve the application url ?
// validate the request origin ?
// retrieve the authenticated user's ID ?
// find the connected FB page ?
// connection exists ?
// Unsubscribe the FB page from Meta ?
// Start a DB tx ?
// Delete the FB connection ?
// checking whether the record was deleted ?
// deactivate FB automations ?
// handle a changed connection ?
// return success ?
// handle unexpected server errors ?

export const DELETE = withAuth(async (req, session) => {
  try {
    const baseUrl = process.env.BETTER_AUTH_URL;

    if (!baseUrl) {
      return NextResponse.json(
        { error: "Application URL is not configured" },
        { status: 500 },
      );
    }

    if (req.headers.get("origin") !== new URL(baseUrl).origin) {
      return NextResponse.json(
        { error: "Invalid request origin" },
        { status: 403 },
      );
    }

    const userId = session.user.id;

    const page = await prisma.facebookPage.findUnique({
      where: { userId },
      select: {
        id: true,
        pageId: true,
      },
    });

    if (!page) {
      return NextResponse.json({ success: true });
    }

    try {
      await unsubscribeFacebookPage(page.pageId);
    } catch {
      return NextResponse.json(
        { error: "Meta did not confirm Page unsubscription" },
        { status: 502 },
      );
    }

    const disconnected = await prisma.$transaction(async (tx) => {
      const result = await tx.facebookPage.deleteMany({
        where: {
          id: page.id,
          userId,
        },
      });

      if (result.count === 0) return false;

      await tx.automation.updateMany({
        where: {
          userId,
          platform: "facebook",
          isActive: true,
        },
        data: {
          isActive: false,
        },
      });

      return true;
    });

    if (!disconnected) {
      return NextResponse.json(
        { error: "Facebook connection changed. Please refresh." },
        { status: 409 },
      );
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Failed to disconnect Facebook" },
      { status: 500 },
    );
  }
});
