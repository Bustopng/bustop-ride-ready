import { createFileRoute } from "@tanstack/react-router";

// Serves the picture of an ad that is live right now. Pictures of ads that are not approved, not paid,
// paused or outside their dates are never served from here.
export const Route = createFileRoute("/api/public/ad-image/$campaignId")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const notFound = new Response("Not found", { status: 404 });
        if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(params.campaignId)) return notFound;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const today = new Date().toISOString().slice(0, 10);
        const { data } = await supabaseAdmin
          .from("ad_campaigns")
          .select("image_path, advertiser:advertisers!inner(is_suspended)")
          .eq("id", params.campaignId)
          .eq("status", "active")
          .lte("start_date", today)
          .gte("end_date", today)
          .eq("advertiser.is_suspended", false)
          .maybeSingle();
        if (!data?.image_path) return notFound;
        const file = await supabaseAdmin.storage.from("ad-creatives").download(data.image_path);
        if (file.error) return notFound;
        return new Response(file.data, {
          headers: {
            "Content-Type": file.data.type || "image/jpeg",
            "Cache-Control": "public, max-age=600",
            "X-Content-Type-Options": "nosniff",
          },
        });
      },
    },
  },
});
