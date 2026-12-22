import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useLiveChat(userId: string) {
  const queryClient = useQueryClient();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => { void queryClient.invalidateQueries({ queryKey: ["chat"] }); }, 150);
    };
    const channel = supabase.channel(`chat-${userId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "booking_messages", filter: `sender_id=neq.${userId}` }, refresh)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "booking_messages", filter: `sender_id=eq.${userId}` }, refresh)
      .subscribe((status) => {
        // Also refresh initially, covering messages sent between the loader and subscription.
        if (status === "SUBSCRIBED") refresh();
      });
    return () => { clearTimeout(timer); void supabase.removeChannel(channel); };
  }, [queryClient, userId]);
}
