import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ChatThread } from "@/components/chat/ChatThread";
import { CustomerShell } from "@/components/layout/CustomerShell";
import { RouteError, RouteNotFound } from "@/components/layout/RouteStates";
import { useLiveChat } from "@/hooks/use-live-chat";
import { bookingQuery } from "@/lib/bookings";
import { chatMessagesQuery } from "@/lib/chat";

export const Route = createFileRoute("/_authenticated/messages/$bookingId")({
  loader: async ({ context, params }) => {
    await context.queryClient.ensureQueryData(bookingQuery(params.bookingId));
    await context.queryClient.ensureInfiniteQueryData(chatMessagesQuery(context.userId, params.bookingId));
  },
  errorComponent: RouteError,
  notFoundComponent: () => <RouteNotFound title="Conversation unavailable">You can only chat about your own bookings.</RouteNotFound>,
  head: () => ({ meta: [
    { title: "Booking chat | BUSTOP" },
    { name: "description", content: "Private messages about your BUSTOP booking." },
    { property: "og:title", content: "Booking chat | BUSTOP" },
    { property: "og:description", content: "Private messages about your BUSTOP booking." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: ConversationPage,
});
function ConversationPage() {
  const { userId } = Route.useRouteContext();
  const { bookingId } = Route.useParams();
  const { data: booking } = useSuspenseQuery(bookingQuery(bookingId));
  useLiveChat(userId);
  return <CustomerShell><div className="mx-auto max-w-2xl px-4 py-5 md:py-10">
    <Link to="/messages" className="text-sm font-semibold text-muted-foreground">← Messages</Link>
    <h1 className="mt-3 text-2xl font-extrabold">{booking.customer_id === userId ? booking.provider.display_name : booking.customer_name}</h1>
    <Link to="/bookings/$bookingId" params={{ bookingId }} className="mt-1 block text-sm text-muted-foreground underline">{booking.service_name} · {booking.reference} · View booking</Link>
    <p className="mt-3 text-xs text-muted-foreground">Only you and the other person on this booking can read these messages. Never share payment passwords or security codes.</p>
    <ChatThread key={bookingId} userId={userId} bookingId={bookingId} />
  </div></CustomerShell>;
}
