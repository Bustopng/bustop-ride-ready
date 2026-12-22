import { infiniteQueryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function validateMessage(body: string): string {
  const text = body.trim();
  if (!text) throw new Error("Write a message first.");
  if ([...text].length > 2000) throw new Error("Keep your message within 2,000 characters.");
  return text;
}
export function chatInboxQuery(userId: string) {
  return infiniteQueryOptions({
    queryKey: ["chat", "inbox", userId], initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase.rpc("get_chat_threads", { p_limit: 30, p_offset: pageParam });
      if (error) throw new Error("We couldn't load your conversations. Please try again.");
      return data;
    },
    getNextPageParam: (last, pages) => last.length ? pages.reduce((n, p) => n + p.length, 0) : undefined,
  });
}
type Cursor = { created_at: string; id: string } | null;
export function chatMessagesQuery(userId: string, bookingId: string) {
  return infiniteQueryOptions({
    queryKey: ["chat", "thread", userId, bookingId], initialPageParam: null as Cursor,
    queryFn: async ({ pageParam }) => {
      let request = supabase.from("booking_messages").select("id, booking_id, sender_id, body, read_at, created_at")
        .eq("booking_id", bookingId).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(50);
      if (pageParam) request = request.or(`created_at.lt.${pageParam.created_at},and(created_at.eq.${pageParam.created_at},id.lt.${pageParam.id})`);
      const { data, error } = await request;
      if (error) throw new Error("We couldn't load these messages. Please try again.");
      return data;
    },
    getNextPageParam: (last) => last.length ? last[last.length - 1] : undefined,
  });
}
export async function sendChatMessage(input: { id: string; bookingId: string; body: string }) {
  const body = validateMessage(input.body);
  const { error } = await supabase.from("booking_messages").insert({ id: input.id, booking_id: input.bookingId, body });
  if (error && error.code !== "23505") throw new Error("Message wasn't sent. Please try again.");
}
export async function markChatRead(userId: string, bookingId: string, ids: string[]) {
  if (!ids.length) return;
  const { error } = await supabase.from("booking_messages").update({ read_at: new Date().toISOString() })
    .eq("booking_id", bookingId).neq("sender_id", userId).is("read_at", null).in("id", ids);
  if (error) throw new Error("Couldn't update read receipts.");
}
