import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useTaskStore, buildSeed, type Item, type Category } from "@/store/tasks";
import { cloudListAll, cloudBulkImport } from "@/lib/items.functions";

const LOCAL_KEYS = ["flowmatrix-store-v2", "flowmatrix-store"];

function readLegacyLocal(): { items: Item[]; categories: Category[] } | null {
  if (typeof window === "undefined") return null;
  for (const k of LOCAL_KEYS) {
    try {
      const raw = localStorage.getItem(k);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      const s = parsed?.state ?? parsed;
      if (Array.isArray(s?.items)) {
        return {
          items: s.items as Item[],
          categories: Array.isArray(s?.categories) ? (s.categories as Category[]) : [],
        };
      }
    } catch {}
  }
  return null;
}

/** Carga los datos del usuario desde la nube; en el primer login sube los locales o la seed. */
export function useCloudSync() {
  const hydrate = useTaskStore((s) => s.hydrate);
  const reset = useTaskStore((s) => s.reset);
  const [ready, setReady] = useState(false);
  const loadingRef = useRef(false);

  const load = async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    try {
      const cloud = await cloudListAll();
      if (!cloud.migrated) {
        const legacy = readLegacyLocal();
        const seed = legacy && legacy.items.length ? legacy : buildSeed();
        const payload = {
          items: seed.items.map((it) => {
            const { id, kind, ...rest } = it as any;
            return { id, kind, data: rest };
          }),
          categories: seed.categories.map((c) => ({ id: c.id, name: c.name })),
        };
        await cloudBulkImport({ data: payload });
        hydrate(seed.items, seed.categories);
        // Limpieza de storage local antiguo tras migrar
        for (const k of LOCAL_KEYS) {
          try { localStorage.removeItem(k); } catch {}
        }
      } else {
        hydrate(cloud.items as Item[], cloud.categories as Category[]);
      }
      setReady(true);
    } catch (e) {
      console.error("cloud sync failed", e);
      setReady(true);
    } finally {
      loadingRef.current = false;
    }
  };

  useEffect(() => {
    load();
    const onFocus = () => {
      cloudListAll()
        .then((c) => { if (c.migrated) hydrate(c.items as Item[], c.categories as Category[]); })
        .catch(() => {});
    };
    window.addEventListener("focus", onFocus);
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") reset();
    });
    return () => {
      window.removeEventListener("focus", onFocus);
      sub.subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return ready;
}