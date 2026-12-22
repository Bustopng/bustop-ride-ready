import { useSuspenseInfiniteQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { MessageCircle } from "lucide-react";

import { CustomerShell } from "@/components/layout/CustomerShell";
import { RouteError, RouteNotFound } from "@/components/layout/RouteStates";
import { Button } from "@/components/ui/button";
import { useLiveChat } from "@/hooks/use-live-chat";
import { chatInboxQuery } from "@/lib/chat";

export const Route = createFileRoute("/_authenticated/messages/")({
  loader: ({ context }) => context.queryClient.ensureInfiniteQueryData(chatInboxQuery(context.userId)),
  errorComponent: RouteError,
  notFoundComponent: () => <RouteNotFound title="Messages unavailable" />,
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
  component: MessagesPage,
});

function MessagesPage() {
  const { userId } = Route.useRouteContext();
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, error } = useSuspenseInfiniteQuery(chatInboxQuery(userId));
  useLiveChat(userId);
  const threads = data.pages.flat();
  return <CustomerShell><div className="mx-auto max-w-2xl px-4 py-5 md:py-10">
    <h1 className="text-3xl font-extrabold md:text-4xl">Messages</h1>
    <p className="mt-2 text-muted-foreground">Private conversations about your bookings.</p>
    {threads.length === 0 ? <div className="py-16 text-center">
      <MessageCircle className="mx-auto size-10" aria-hidden="true" />
      <h2 className="mt-4 text-xl font-bold">No conversations yet</h2>
      <p className="mt-2 text-muted-foreground">Book a service to start chatting with your provider.</p>
      <Button asChild className="mt-6 rounded-full"><Link to="/explore">Find a service</Link></Button>
    </div> : <ul className="mt-6 grid gap-3">{threads.map(t => <li key={t.booking_id}>
      <Link to="/messages/$bookingId" params={{ bookingId: t.booking_id }} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 rounded-3xl border bg-card p-5 shadow-card transition-colors hover:bg-accent">
        <div className="min-w-0"><h2 className="truncate font-bold">{t.other_name}</h2><p className="truncate text-xs text-muted-foreground">{t.service_name} · {t.reference}</p><p className="mt-2 truncate text-sm">{t.last_body ?? "Start a conversation"}</p></div>
        {t.unread_count > 0 ? <span className="h-fit rounded-full bg-primary px-2 py-1 text-xs text-primary-foreground">{t.unread_count} unread</span> : null}
      </Link>
    </li>)}</ul>}
    {error ? <p role="alert" className="mt-4">Couldn't load more conversations. Try again.</p> : null}
    {hasNextPage ? <Button variant="outline" className="mt-6 w-full rounded-full" disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}>{isFetchingNextPage ? "Loading…" : "Load more conversations"}</Button> : null}
  </div></CustomerShell>;
}
