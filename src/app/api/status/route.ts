import { getPublicProviders } from "@/server/ai-providers";
import { isSupabaseConfigured } from "@/server/supabase-auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const providers = await getPublicProviders();
  const configuredProviders = providers.filter((provider) => provider.configured);
  const supabaseConfigured = isSupabaseConfigured();

  return Response.json(
    {
      ai: {
        mode: configuredProviders.length > 0 ? "live" : "unconfigured",
        configuredProviders: configuredProviders.map((provider) => provider.id),
      },
      storage: {
        mode: supabaseConfigured ? "supabase" : "local",
        authRequired: supabaseConfigured,
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
