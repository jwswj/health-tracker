import { NextRequest, NextResponse } from "next/server"
import { getDb } from "@/lib/db"
import {
  exchangeGoogleCode,
  GOOGLE_STATE_COOKIE,
  GOOGLE_VERIFIER_COOKIE,
} from "@/lib/auth/google"
import {
  createUserWithProfile,
  findUserByEmail,
  findUserByGoogleId,
  linkGoogleAccount,
} from "@/lib/auth/account"
import {
  createSession,
  sessionCookieOptions,
  SESSION_COOKIE_NAME,
} from "@/lib/auth/session"

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl
  const code = searchParams.get("code")
  const state = searchParams.get("state")
  const next = searchParams.get("next") ?? "/biomarkers"

  const storedState = request.cookies.get(GOOGLE_STATE_COOKIE)?.value
  const codeVerifier = request.cookies.get(GOOGLE_VERIFIER_COOKIE)?.value

  if (!code || !state || !storedState || state !== storedState || !codeVerifier) {
    return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`)
  }

  try {
    const googleUser = await exchangeGoogleCode({
      code,
      codeVerifier,
      redirectUri: `${origin}/api/auth/callback`,
    })

    const db = await getDb()

    let user = await findUserByGoogleId(db, googleUser.sub)

    if (!user) {
      const byEmail = await findUserByEmail(db, googleUser.email)
      if (byEmail) {
        await linkGoogleAccount(db, byEmail.id, googleUser.sub)
        user = byEmail
      } else {
        user = await createUserWithProfile(db, {
          email: googleUser.email,
          fullName: googleUser.name,
          googleId: googleUser.sub,
          emailConfirmed: googleUser.emailVerified,
        })
      }
    }

    const session = await createSession(db, user.id)

    const response = NextResponse.redirect(`${origin}${next}`)
    response.cookies.set(
      SESSION_COOKIE_NAME,
      session.token,
      sessionCookieOptions(session.expiresAt)
    )
    response.cookies.delete(GOOGLE_STATE_COOKIE)
    response.cookies.delete(GOOGLE_VERIFIER_COOKIE)
    return response
  } catch {
    return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`)
  }
}
