/**
 * Runtime verification of RLS + escalation-prevention triggers for
 * `public.profiles` and `public.user_planes`.
 *
 * Runs entirely with the anon key: each test signs up a fresh disposable
 * user (auto-confirm is enabled) and drives the Data API as that user.
 *
 * profiles:
 *   - user may insert their own profile row
 *   - insert-escalation trigger clamps plan_type/diamonds_balance to defaults
 *   - user may update non-sensitive fields (wallpaper_opacity)
 *   - update-escalation trigger REJECTS plan_type / diamonds_balance /
 *     last_reset_date changes
 *
 * user_planes:
 *   - user may insert their own row only when plan = 'free'
 *   - user may NOT insert a non-free plan (RLS with_check fails)
 *   - user may NOT update the plan (no UPDATE policy => 0 rows affected)
 *
 * Note: without service_role we cannot delete the disposable auth users
 * after each test; emails are randomized so runs never collide. These
 * tests are meant to be run on-demand as a security check, not in a hot
 * CI loop.
 */

import "https://deno.land/std@0.224.0/dotenv/load.ts";
import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { assert, assertEquals, assertExists } from "https://deno.land/std@0.224.0/assert/mod.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? Deno.env.get("VITE_SUPABASE_URL")!;
const ANON_KEY =
  Deno.env.get("SUPABASE_ANON_KEY") ??
  Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ??
  Deno.env.get("VITE_SUPABASE_PUBLISHABLE_KEY") ??
  Deno.env.get("VITE_SUPABASE_ANON_KEY")!;

assertExists(SUPABASE_URL, "SUPABASE_URL must be set");
assertExists(ANON_KEY, "anon/publishable key must be set");

interface TestUser {
  id: string;
  email: string;
  client: SupabaseClient; // authenticated as this user
}

async function signUpTestUser(): Promise<TestUser> {
  const rand = crypto.randomUUID();
  const email = `rls-test-${rand.slice(0, 12)}@example.test`;
  const password = `Test-${rand}!Aa9`;

  const client = createClient(SUPABASE_URL, ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.signUp({ email, password });
  if (error) throw new Error(`signUp failed: ${error.message}`);
  const id = data.user?.id;
  if (!id) throw new Error("signUp returned no user id (email confirm may be required)");

  // If the project auto-confirms emails, the session is present already. If
  // not, force a sign-in to obtain one.
  if (!data.session) {
    const { error: signInErr } = await client.auth.signInWithPassword({ email, password });
    if (signInErr) throw new Error(`signIn failed: ${signInErr.message}`);
  }
  return { id, email, client };
}

// ---------------------------------------------------------------------------
// profiles
// ---------------------------------------------------------------------------

Deno.test("profiles: insert-escalation trigger clamps privileged fields to defaults", async () => {
  const u = await signUpTestUser();
  const { data, error } = await u.client
    .from("profiles")
    .insert({
      user_id: u.id,
      email: u.email,
      plan_type: "Enterprise",
      diamonds_balance: 999999,
    })
    .select("plan_type, diamonds_balance")
    .single();

  assertEquals(error, null, `insert should succeed, got: ${error?.message}`);
  assertExists(data);
  assertEquals(data.plan_type, "Genesis", "plan_type must be forced to Genesis on insert");
  assertEquals(data.diamonds_balance, 500, "diamonds_balance must be forced to 500 on insert");
});

Deno.test("profiles: user CAN update non-sensitive fields (wallpaper_opacity)", async () => {
  const u = await signUpTestUser();
  await u.client.from("profiles").insert({ user_id: u.id, email: u.email });
  const { error, data } = await u.client
    .from("profiles")
    .update({ wallpaper_opacity: 0.77 })
    .eq("user_id", u.id)
    .select("wallpaper_opacity")
    .single();
  assertEquals(error, null, `expected update to succeed, got: ${error?.message}`);
  assertEquals(data?.wallpaper_opacity, 0.77);
});

Deno.test("profiles: update-escalation trigger REJECTS plan_type change", async () => {
  const u = await signUpTestUser();
  await u.client.from("profiles").insert({ user_id: u.id, email: u.email });
  const { error } = await u.client
    .from("profiles")
    .update({ plan_type: "Enterprise" })
    .eq("user_id", u.id);
  assertExists(error, "expected trigger to raise; update must NOT be silently allowed");
  assert(
    /plan_type cannot be modified/i.test(error!.message),
    `expected 'plan_type cannot be modified' error, got: ${error!.message}`,
  );
});

Deno.test("profiles: update-escalation trigger REJECTS diamonds_balance change", async () => {
  const u = await signUpTestUser();
  await u.client.from("profiles").insert({ user_id: u.id, email: u.email });
  const { error } = await u.client
    .from("profiles")
    .update({ diamonds_balance: 999999 })
    .eq("user_id", u.id);
  assertExists(error, "expected trigger to raise on diamonds_balance change");
  assert(
    /diamonds_balance cannot be modified/i.test(error!.message),
    `expected 'diamonds_balance cannot be modified' error, got: ${error!.message}`,
  );
});

Deno.test("profiles: update-escalation trigger REJECTS last_reset_date change", async () => {
  const u = await signUpTestUser();
  await u.client.from("profiles").insert({ user_id: u.id, email: u.email });
  const { error } = await u.client
    .from("profiles")
    .update({ last_reset_date: new Date(0).toISOString() })
    .eq("user_id", u.id);
  assertExists(error, "expected trigger to raise on last_reset_date change");
  assert(
    /last_reset_date cannot be modified/i.test(error!.message),
    `expected 'last_reset_date cannot be modified' error, got: ${error!.message}`,
  );
});

// ---------------------------------------------------------------------------
// user_planes
// ---------------------------------------------------------------------------

Deno.test("user_planes: user CAN insert their own row with plan='free'", async () => {
  const u = await signUpTestUser();
  const { data, error } = await u.client
    .from("user_planes")
    .insert({ user_id: u.id, plan: "free", status: "active" })
    .select("plan")
    .single();
  assertEquals(error, null, `expected free-plan insert to succeed, got: ${error?.message}`);
  assertEquals(data?.plan, "free");
});

Deno.test("user_planes: RLS BLOCKS inserting a paid plan (plan!='free')", async () => {
  const u = await signUpTestUser();
  const { error } = await u.client
    .from("user_planes")
    .insert({ user_id: u.id, plan: "pro", status: "active" });
  assertExists(error, "expected RLS to reject plan!='free' insert");
  assert(
    /row-level security|violates/i.test(error!.message),
    `expected RLS violation, got: ${error!.message}`,
  );
});

Deno.test(
  "user_planes: no UPDATE policy exists — user cannot mutate their own plan row",
  async () => {
    const u = await signUpTestUser();
    // Insert a free plan the user is allowed to own.
    const { error: insertErr } = await u.client
      .from("user_planes")
      .insert({ user_id: u.id, plan: "free", status: "active" });
    assertEquals(insertErr, null, `seed insert failed: ${insertErr?.message}`);

    // Attempt to mutate. With no UPDATE policy PostgREST silently affects 0 rows.
    const { data, error } = await u.client
      .from("user_planes")
      .update({ status: "cancelled" })
      .eq("user_id", u.id)
      .select("status");

    assertEquals(error, null, `unexpected error: ${error?.message}`);
    assertEquals(
      data?.length ?? 0,
      0,
      "no UPDATE policy on user_planes — 0 rows should be updated",
    );

    // Confirm the row is unchanged from the user's own SELECT view.
    const { data: after } = await u.client
      .from("user_planes")
      .select("status, plan")
      .eq("user_id", u.id)
      .single();
    assertEquals(after?.status, "active", "status must be unchanged");
    assertEquals(after?.plan, "free", "plan must be unchanged");
  },
);
