// In-app notifications. They are written by the booking steps in the database; people only read and dismiss their own.
import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

export function notificationsQuery(userId: string) {
  return queryOptions({
    queryKey: ["notifications", userId],
    queryFn: async () => {
      const [list, unread] = await Promise.all([
        supabase
          .from("notifications")
          .select("id, title, body, booking_id, read_at, created_at")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .order("id")
          .limit(40),
        supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", userId).is("read_at", null),
      ]);
      if (list.error) throw new Error(list.error.message);
      if (unread.error) throw new Error(unread.error.message);
      return { items: list.data, unread: unread.count ?? 0 };
    },
  });
}

export async function markAllRead(userId: string) {
  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", userId)
    .is("read_at", null);
  if (error) throw new Error(error.message);
}
