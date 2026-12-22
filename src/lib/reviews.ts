import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { supabase } from '@/integrations/supabase/client';
import type { BookingRole, BookingStatus } from '@/lib/bookings';

export const reviewInput = z.object({
  bookingId: z.uuid(),
  rating: z.number().int().min(1).max(5),
  body: z.string().trim().max(1000),
});
export function canReview(status: BookingStatus, role: BookingRole) {
  return status === 'completed' && role === 'customer';
}
export const REVIEW_PAGE_SIZE = 10;
export function providerReviewsQuery(providerId: string, serviceId?: string, page = 1) {
  return queryOptions({
    queryKey: ['reviews', 'public', providerId, serviceId ?? '', page],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_provider_reviews', {
        p_provider_id: providerId, ...(serviceId ? { p_service_id: serviceId } : {}),
        p_limit: REVIEW_PAGE_SIZE, p_offset: (page - 1) * REVIEW_PAGE_SIZE,
      });
      if (error) throw new Error('We couldn’t load reviews. Please try again.');
      return { reviews: data, total: Number(data[0]?.total_count ?? 0) };
    },
  });
}
export function bookingReviewQuery(bookingId: string, userId: string) {
  return queryOptions({
    queryKey: ['reviews', 'booking', bookingId, userId],
    queryFn: async () => {
      const { data, error } = await supabase.from('reviews')
        .select('id, rating, body, service_name').eq('booking_id', bookingId).maybeSingle();
      if (error) throw new Error('We couldn’t load your review. Please try again.');
      return data;
    },
  });
}
export async function submitReview(input: z.infer<typeof reviewInput>) {
  const clean = reviewInput.parse(input);
  const { error } = await supabase.rpc('submit_booking_review', {
    p_booking_id: clean.bookingId, p_rating: clean.rating, p_body: clean.body,
  });
  if (error) {
    const messages: Record<string, string> = {
      ALREADY_REVIEWED: 'You’ve already reviewed this booking. Refresh to see your review.',
      REVIEW_NOT_COMPLETE: 'Confirm completion before reviewing this service.',
      NOT_ALLOWED: 'Only the customer who booked this service can review it.',
      NOT_SIGNED_IN: 'Sign in to leave your review.',
      INVALID_RATING: 'Choose between 1 and 5 stars.',
      REVIEW_TOO_LONG: 'Keep your review within 1,000 characters.',
    };
    const code = Object.keys(messages).find((key) => error.message.includes(key));
    throw new Error((code && messages[code]) || 'We couldn’t publish your review. Please try again.');
  }
}
