import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

// Creates temporary photo links for public car listings. Only files that belong
// to a car in the catalog are signed, so visitors never get direct file access.
// Uses the publishable key: the storage policy only allows reading images that
// belong to a listed car, so no service role secret is needed on Vercel.
function createPublicSupabaseClient() {
  const url = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL;
  const key =
    process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error("Não foi possível carregar as fotos");
  }
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export const signCarPhotos = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ paths: z.array(z.string().min(1).max(300)).max(500) }).parse(input),
  )
  .handler(async ({ data }) => {
    if (!data.paths.length) return [] as { path: string; signedUrl: string | null }[];
    const supabase = createPublicSupabaseClient();
    const { data: cars, error } = await supabase
      .from("cars")
      .select("fotos")
      .overlaps("fotos", data.paths);
    if (error) throw new Error("Não foi possível carregar as fotos");
    const allowed = new Set((cars ?? []).flatMap((c) => c.fotos ?? []));
    const paths = data.paths.filter((p) => allowed.has(p));
    if (!paths.length) return [];
    const { data: signed } = await supabase.storage
      .from("car-images")
      .createSignedUrls(paths, 60 * 60 * 24);
    return (signed ?? []).map((s, i) => ({ path: paths[i], signedUrl: s.signedUrl ?? null }));
  });
