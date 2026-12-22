import { useMutation, useQueryClient, useSuspenseInfiniteQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/forms/Field";
import { chatMessagesQuery, markChatRead, sendChatMessage } from "@/lib/chat";
import { cn } from "@/lib/utils";

export function ChatThread({ userId, bookingId }: { userId: string; bookingId: string }) {
  const queryClient = useQueryClient();
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, error: loadError } = useSuspenseInfiniteQuery(chatMessagesQuery(userId, bookingId));
  const messages = data.pages.flat().slice().reverse();
  const [body, setBody] = useState("");
  const retryId = useRef<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const lastId = messages[messages.length - 1]?.id;
  useEffect(() => { bottom.current?.scrollIntoView({ block: "nearest" }); }, [lastId]);
  const read = useMutation({
    mutationFn: (ids: string[]) => markChatRead(userId, bookingId, ids),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["chat"] }),
  });
  const unreadIds = messages.filter(m => m.sender_id !== userId && !m.read_at).map(m => m.id).join(",");
  const { mutate: markRead } = read;
  useEffect(() => { if (unreadIds) markRead(unreadIds.split(",")); }, [unreadIds, markRead]);
  const send = useMutation({
    mutationFn: sendChatMessage,
    onSuccess: () => {
      setBody(""); retryId.current = null;
      void queryClient.invalidateQueries({ queryKey: ["chat"] });
    },
  });
  return (
    <section className="mt-6 overflow-hidden rounded-3xl border bg-card shadow-card" aria-label="Conversation">
      <div className="max-h-[55dvh] min-h-64 overflow-y-auto p-4">
        {hasNextPage ? <Button variant="ghost" className="mb-4 w-full" disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}>{isFetchingNextPage ? "Loading…" : "Load earlier messages"}</Button> : null}
        {loadError ? <p role="alert">Couldn't load earlier messages. Try again.</p> : null}
        {messages.length === 0 ? <p className="py-16 text-center text-muted-foreground">No messages yet. Say hello or share details about this booking.</p> : null}
        <ol className="grid gap-3" aria-label="Messages">
          {messages.map(m => {
            const mine = m.sender_id === userId;
            return <li key={m.id} className={cn("max-w-[85%] rounded-2xl p-3", mine ? "justify-self-end bg-primary text-primary-foreground" : "justify-self-start bg-secondary")}>
              <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{m.body}</p>
              <p className="mt-1 text-xs opacity-70">{mine ? "You" : "Received"} · {new Date(m.created_at).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}{mine ? ` · ${m.read_at ? "Read" : "Sent"}` : ""}</p>
            </li>;
          })}
        </ol>
        <div ref={bottom} />
      </div>
      <form className="grid gap-3 border-t p-4" onSubmit={e => {
        e.preventDefault(); retryId.current ??= crypto.randomUUID();
        send.mutate({ id: retryId.current, bookingId, body });
      }}>
        <label htmlFor="chat-message" className="text-sm font-semibold">Your message</label>
        <textarea id="chat-message" className={cn(inputClass, "min-h-24 resize-y")} value={body} maxLength={2000} disabled={send.isPending} onChange={e => { setBody(e.target.value); retryId.current = null; send.reset(); }} placeholder="Write a message…" />
        {send.error ? <p role="alert" className="text-sm text-destructive">{send.error.message}</p> : null}
        {read.error ? <p role="status" className="text-sm text-muted-foreground">Read receipts couldn't update. <button type="button" className="underline" onClick={() => markRead(unreadIds.split(",").filter(Boolean))}>Retry</button></p> : null}
        <Button type="submit" disabled={!body.trim() || send.isPending} className="h-12 rounded-full">{send.isPending ? "Sending…" : "Send message"}</Button>
      </form>
    </section>
  );
}
