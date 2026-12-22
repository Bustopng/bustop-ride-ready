import { useEffect, useRef } from "react";

import { recordAdEvent } from "@/lib/ad-tracking";

/** Counts a view once the ad is at least half on screen. */
export function useAdImpression<T extends HTMLElement>(campaignId: string) {
  const ref = useRef<T | null>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          void recordAdEvent(campaignId, "impression");
        }
      },
      { threshold: 0.5 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [campaignId]);
  return ref;
}
