import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const allowedStatuses = new Set(["draft", "active", "completed"]);

export async function POST(request: Request) {
  let supabase: Awaited<ReturnType<typeof createClient>>;
  let user: User;
  try {
    supabase = await createClient();
    const {
      data: { user: authenticatedUser },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !authenticatedUser) {
      return NextResponse.json(
        { error: "Your session is missing or expired. Sign in again to create a camp." },
        { status: 401 },
      );
    }
    user = authenticatedUser;
  } catch {
    return NextResponse.json(
      { error: "Could not verify your sign-in with Supabase. Check your connection and try again." },
      { status: 503 },
    );
  }

  let input: Record<string, unknown>;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid camp form submission." }, { status: 400 });
  }

  const name = typeof input.name === "string" ? input.name.trim() : "";
  const slug = typeof input.slug === "string" ? input.slug.trim() : "";
  const startDate = typeof input.start_date === "string" ? input.start_date : "";
  const endDate = typeof input.end_date === "string" ? input.end_date : "";
  const timezone = typeof input.timezone === "string" ? input.timezone.trim() : "";
  const status = typeof input.status === "string" ? input.status : "";

  if (!name || !slugPattern.test(slug) || !startDate || !endDate || endDate < startDate || !timezone || !allowedStatuses.has(status)) {
    return NextResponse.json({ error: "Check the camp name, slug, dates, timezone and status." }, { status: 400 });
  }

  // Verify the identity again immediately before the INSERT. The route's SSR
  // client reads the same auth cookies sent by the browser and sends that JWT
  // to PostgREST, so this UUID must match auth.uid() for the INSERT policy.
  const {
    data: { user: insertUser },
    error: insertAuthError,
  } = await supabase.auth.getUser();
  const { data: { session } } = await supabase.auth.getSession();
  const sessionMatchesUser =
    Boolean(session?.access_token) && session?.user.id === insertUser?.id;

  if (process.env.NODE_ENV === "development") {
    console.info("Camp creation request", {
      execution: "server",
      authenticatedUserId: insertUser?.id ?? null,
      sessionUserId: session?.user.id ?? null,
      validSession: sessionMatchesUser,
      userLookupError: insertAuthError?.message ?? null,
    });
  }

  if (insertAuthError || !insertUser || !sessionMatchesUser) {
    return NextResponse.json(
      { error: "Your session is missing or expired. Sign in again to create a camp." },
      { status: 401 },
    );
  }

  const { data: camp, error: createError } = await supabase
    .from("camps")
    .insert({
      name,
      slug,
      start_date: startDate,
      end_date: endDate,
      timezone,
      status,
      public_scoreboard_enabled: input.public_scoreboard_enabled === true,
      created_by: insertUser.id,
    })
    .select("id")
    .single();

  if (createError) {
    if (process.env.NODE_ENV === "development") {
      console.error("Camp creation failed", {
        execution: "server",
        authenticatedUserId: insertUser.id,
        validSession: sessionMatchesUser,
        code: createError.code,
        message: createError.message,
        details: createError.details,
        hint: createError.hint,
      });
    } else {
      console.error("Camp creation failed", { code: createError.code });
    }
    return NextResponse.json(
      {
        error: `Camp creation failed: ${createError.message}`,
        ...(process.env.NODE_ENV === "development" && {
          code: createError.code,
          details: createError.details,
          hint: createError.hint,
        }),
      },
      { status: createError.code === "42501" ? 403 : 400 },
    );
  }

  const { data: membership, error: membershipError } = await supabase
    .from("camp_memberships")
    .select("role")
    .eq("camp_id", camp.id)
    .eq("user_id", insertUser.id)
    .maybeSingle();

  if (membershipError || membership?.role !== "camp_admin") {
    console.error("Camp creator membership verification failed", {
      campId: camp.id,
      userId: insertUser.id,
      message: membershipError?.message,
    });
    return NextResponse.json(
      { error: "The camp was created, but its admin membership could not be verified. Contact your Supabase administrator before continuing." },
      { status: 500 },
    );
  }

  return NextResponse.json({ id: camp.id, role: membership.role }, { status: 201 });
}
