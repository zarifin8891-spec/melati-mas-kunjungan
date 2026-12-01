import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "Unauthorized" }, 401);

  const adminClient = createClient(supabaseUrl, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: { user: caller }, error: callerError } = await adminClient.auth.getUser(token);
  if (callerError || !caller) return json({ error: "Unauthorized" }, 401);

  const { data: profile } = await adminClient.from("profiles").select("role, active").eq("id", caller.id).single();
  if (!profile || profile.role !== "admin" || profile.active === false) return json({ error: "Admin access required" }, 403);

  const body = await req.json().catch(() => ({}));
  const action = body.action;

  if (action === "create") {
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const fullName = String(body.full_name || "").trim();
    const role = body.role === "admin" ? "admin" : "marketing";
    const active = body.active !== false;
    if (!email || !password || password.length < 6) return json({ error: "Email dan password minimal 6 karakter wajib diisi." }, 400);
    const { data, error } = await adminClient.auth.admin.createUser({ email, password, email_confirm: true, ban_duration: active ? "none" : "876000h", user_metadata: { full_name: fullName } });
    if (error) return json({ error: error.message }, 400);
    if (!data.user) return json({ error: "User gagal dibuat." }, 500);
    const { error: profileError } = await adminClient.from("profiles").upsert({ id: data.user.id, email, full_name: fullName, role, active }, { onConflict: "id" });
    if (profileError) return json({ error: profileError.message }, 400);
    return json({ ok: true, user_id: data.user.id });
  }

  if (action === "update") {
    const userId = String(body.user_id || "");
    const fullName = String(body.full_name || "").trim();
    const role = body.role === "admin" ? "admin" : "marketing";
    const active = body.active !== false;
    if (!userId) return json({ error: "user_id wajib diisi." }, 400);
    if (userId === caller.id && (!active || role !== "admin")) return json({ error: "Admin aktif terakhir tidak boleh dinonaktifkan atau diturunkan role-nya." }, 400);
    const { error: authError } = await adminClient.auth.admin.updateUserById(userId, { user_metadata: { full_name: fullName }, ban_duration: active ? "none" : "876000h" });
    if (authError) return json({ error: authError.message }, 400);
    const { error: profileError } = await adminClient.from("profiles").update({ full_name: fullName, role, active }).eq("id", userId);
    if (profileError) return json({ error: profileError.message }, 400);
    return json({ ok: true, active });
  }

  if (action === "reset_password") {
    const userId = String(body.user_id || "");
    const password = String(body.password || "");
    if (!userId || password.length < 6) return json({ error: "User dan password minimal 6 karakter wajib diisi." }, 400);
    const { error } = await adminClient.auth.admin.updateUserById(userId, { password });
    if (error) return json({ error: error.message }, 400);
    return json({ ok: true });
  }

  if (action === "delete") {
    const userId = String(body.user_id || "");
    if (!userId || userId === caller.id) return json({ error: "Admin tidak dapat menghapus akun sendiri." }, 400);
    const { error } = await adminClient.auth.admin.deleteUser(userId);
    if (error) return json({ error: error.message }, 400);
    return json({ ok: true });
  }

  return json({ error: "Unknown action" }, 400);
});