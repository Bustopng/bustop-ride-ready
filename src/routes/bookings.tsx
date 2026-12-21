import { createFileRoute } from "@tanstack/react-router";
import { CalendarCheck } from "lucide-react";

import { CustomerShell } from "@/components/layout/CustomerShell";
import { ComingSoon } from "@/components/layout/RouteStates";

export const Route = createFileRoute("/bookings")({
  head: () => ({
    meta: [
      { title: "Your bookings | BUSTOP" },
      { name: "description", content: "Track upcoming and past service bookings on BUSTOP." },
      { property: "og:title", content: "Your bookings | BUSTOP" },
      { property: "og:description", content: "Track upcoming and past service bookings on BUSTOP." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: () => (
    <CustomerShell>
      <ComingSoon
        icon={<CalendarCheck className="size-7" aria-hidden="true" />}
        title="No bookings yet"
        body="Online booking is on its way. Your upcoming and past appointments will appear here."
      />
    </CustomerShell>
  ),
});
