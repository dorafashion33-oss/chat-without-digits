// supabase/functions/claim-username/index.ts
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  try {
    const { username, password, display_name } = await req.json().catch(() => ({}));

    // 1. Username sanitize & validate
    const raw = String(username || "").trim().toLowerCase();
    const cleanUsername = raw
      .replace(/^@+/, "")
      .replace(/\s+/g, "_")
      .replace(/[^a-z0-9_]/g, "")
      .replace(/_+/g, "_")
      .replace(/^_|_$/g, "");

    if (cleanUsername.length < 3 || cleanUsername.length > 20) {
      return json(
        { error: "Username must be between 3 and 20 characters (a-z, 0-9, _ only)." },
        400
      );
    }

    if (!password || String(password).length < 6) {
      return json({ error: "Password must be at least 6 characters." }, 400);
    }

    // 2. Initialize Supabase Admin (bypasses MX checks & confirms email automatically)
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const admin = createClient(supabaseUrl, supabaseServiceKey);

    // 3. Check if username is already taken in public.profiles
    const { data: existingUser, error: checkErr } = await admin
      .from("profiles")
      .select("id, username")
      .eq("username", cleanUsername)
      .maybeSingle();

    if (checkErr) {
      console.error("Profile check error:", checkErr);
    }

    if (existingUser) {
      return json(
        { error: `Username @${cleanUsername} is already claimed! Please choose another one.` },
        409
      );
    }

    // 4. Unique internal email mapped to this username
    const internalEmail = `${cleanUsername}@buzz.internal`;

    // 5. Create user via Admin API with email_confirm: true (INSTANT CONFIRMATION)
    const { data: newUser, error: createErr } = await admin.auth.admin.createUser({
      email: internalEmail,
      password: String(password),
      email_confirm: true, // ✅ Never blocks for confirmation link or MX records!
      user_metadata: {
        username: cleanUsername,
        display_name: display_name ? String(display_name).trim() : cleanUsername,
      },
    });

    if (createErr) {
      // If user auth already exists but profiles was missing
      if (createErr.message?.toLowerCase().includes("already registered")) {
        return json(
          { error: `Username @${cleanUsername} is already registered. Please log in.` },
          409
        );
      }
      return json({ error: createErr.message || "Failed to create account" }, 400);
    }

    return json({
      success: true,
      username: cleanUsername,
      email: internalEmail,
      user_id: newUser.user?.id,
      message: `Account claimed successfully! Welcome to Buzz, @${cleanUsername}!`,
    });
  } catch (err: any) {
    console.error("Claim username unexpected error:", err);
    return json({ error: err.message || "Internal server error" }, 500);
  }
});
