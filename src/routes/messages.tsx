import { createFileRoute } from "@tanstack/react-router";
import { MessageCircle } from "lucide-react";

import { CustomerShell } from "@/components/layout/CustomerShell";
import { ComingSoon } from "@/components/layout/RouteStates";

export const Route = createFileRoute("/messages")({
  head: () => ({
    meta: [
      { title: "Messages | BUSTOP" },
      { name: "description", content: "Chat with your service providers on BUSTOP." },
      { property: "og:title", content: "Messages | BUSTOP" },
      { property: "og:description", content: "Chat with your service providers on BUSTOP." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: () => (
    <CustomerShell>
      <ComingSoon
        icon={<MessageCircle className="size-7" aria-hidden="true" />}
        title="Messaging is coming soon"
        body="Chat isn't available yet. For now, share details in your booking note and follow updates in Bookings and Notifications."
      />
    </CustomerShell>
  ),
});
