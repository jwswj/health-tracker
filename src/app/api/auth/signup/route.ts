import { NextRequest, NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseSecretKey, getSupabaseUrl } from "@/lib/supabase/env";

type SignUpPayload = {
  email?: string;
  password?: string;
  fullName?: string;
};

async function findUserByEmail(
  adminClient: SupabaseClient,
  email: string
) {
  const normalized = email.trim().toLowerCase();
  const maxPages = 20;
  const perPage = 100;

  for (let page = 1; page <= maxPages; page += 1) {
    const { data, error } = await adminClient.auth.admin.listUsers({
      page,
      perPage,
    });

    if (error) {
      throw new Error(error.message);
    }

    const user = data.users.find((candidate) => {
      return candidate.email?.toLowerCase() === normalized;
    });

    if (user) {
      return user;
    }

    if (data.users.length < perPage) {
      break;
    }
  }

  return null;
}

export async function POST(request: NextRequest) {
  const { email, password, fullName } = (await request.json()) as SignUpPayload;

  if (!email || !password || password.length < 6) {
    return NextResponse.json(
      { error: "email and password (min 6 chars) are required" },
      { status: 400 }
    );
  }

  const supabaseUrl = getSupabaseUrl();
  const supabaseSecretKey = getSupabaseSecretKey();

  if (!supabaseUrl || !supabaseSecretKey) {
    return NextResponse.json(
      { error: "Server auth is not configured (missing SUPABASE_SECRET_KEY)." },
      { status: 500 }
    );
  }

  const adminClient = createSupabaseClient(supabaseUrl, supabaseSecretKey, {
    auth: { persistSession: false },
  });

  try {
    const existing = await findUserByEmail(adminClient, email);

    if (existing) {
      const shouldConfirm = !existing.email_confirmed_at;
      const shouldUpdateName = Boolean(
        fullName && existing.user_metadata?.full_name !== fullName
      );

      if (shouldConfirm || shouldUpdateName) {
        const { error: updateError } = await adminClient.auth.admin.updateUserById(
          existing.id,
          {
            email_confirm: true,
            user_metadata: {
              ...existing.user_metadata,
              ...(fullName ? { full_name: fullName } : {}),
            },
          }
        );

        if (updateError) {
          throw new Error(updateError.message);
        }
      }

      return NextResponse.json({ userId: existing.id, created: false });
    }

    const { data, error } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        ...(fullName ? { full_name: fullName } : {}),
      },
    });

    if (error || !data.user) {
      throw new Error(error?.message ?? "Failed to create user");
    }

    return NextResponse.json({ userId: data.user.id, created: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Sign up failed" },
      { status: 500 }
    );
  }
}
