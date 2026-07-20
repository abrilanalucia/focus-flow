import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const cloudListAll = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [itemsRes, catsRes, flagRes] = await Promise.all([
      context.supabase.from("items").select("id, kind, data").eq("user_id", context.userId),
      context.supabase.from("categories").select("id, name").eq("user_id", context.userId),
      context.supabase.from("user_flags").select("migrated_v2").eq("user_id", context.userId).maybeSingle(),
    ]);
    if (itemsRes.error) throw itemsRes.error;
    if (catsRes.error) throw catsRes.error;
    const items = (itemsRes.data ?? []).map((r: any) => ({ ...(r.data as object), id: r.id, kind: r.kind }));
    const categories = (catsRes.data ?? []) as { id: string; name: string }[];
    const migrated = flagRes.data?.migrated_v2 ?? false;
    return { items, categories, migrated };
  });

export const cloudUpsertItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; kind: string; data: unknown }) => input)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("items")
      .upsert({ id: data.id, kind: data.kind, data: data.data as any, user_id: context.userId });
    if (error) throw error;
    return { ok: true };
  });

export const cloudDeleteItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("items").delete().eq("id", data.id).eq("user_id", context.userId);
    if (error) throw error;
    return { ok: true };
  });

export const cloudUpsertCategory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; name: string }) => input)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("categories")
      .upsert({ id: data.id, name: data.name, user_id: context.userId }, { onConflict: "user_id,name" });
    if (error) throw error;
    return { ok: true };
  });

export const cloudBulkImport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { items: Array<{ id: string; kind: string; data: unknown }>; categories: Array<{ id: string; name: string }> }) => input)
  .handler(async ({ data, context }) => {
    if (data.categories.length) {
      const rows = data.categories.map((c) => ({ id: c.id, name: c.name, user_id: context.userId }));
      const { error } = await context.supabase.from("categories").upsert(rows, { onConflict: "user_id,name" });
      if (error) throw error;
    }
    if (data.items.length) {
      const rows = data.items.map((it) => ({ id: it.id, kind: it.kind, data: it.data as any, user_id: context.userId }));
      const { error } = await context.supabase.from("items").upsert(rows);
      if (error) throw error;
    }
    const { error: fErr } = await context.supabase
      .from("user_flags")
      .upsert({ user_id: context.userId, migrated_v2: true });
    if (fErr) throw fErr;
    return { ok: true };
  });

export const cloudMarkMigrated = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { error } = await context.supabase
      .from("user_flags")
      .upsert({ user_id: context.userId, migrated_v2: true });
    if (error) throw error;
    return { ok: true };
  });