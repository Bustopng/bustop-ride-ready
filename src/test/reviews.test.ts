import { describe, expect, it } from 'vitest';
import { canReview, reviewInput } from '@/lib/reviews';

describe('service reviews', () => {
  it('only lets customers review completed bookings', () => {
    expect(canReview('completed', 'customer')).toBe(true);
    for (const status of ['requested', 'quoted', 'confirmed', 'in_progress', 'collected', 'processing', 'out_for_delivery', 'awaiting_confirmation', 'declined', 'cancelled'] as const) {
      expect(canReview(status, 'customer')).toBe(false);
    }
    expect(canReview('completed', 'provider')).toBe(false);
  });
  it('accepts only whole star ratings from 1 to 5', () => {
    for (const rating of [0, 6, 2.5]) expect(reviewInput.safeParse({ bookingId: '11111111-1111-4111-8111-111111111111', rating, body: '' }).success).toBe(false);
    for (const rating of [1, 2, 3, 4, 5]) expect(reviewInput.safeParse({ bookingId: '11111111-1111-4111-8111-111111111111', rating, body: '' }).success).toBe(true);
  });
  it('allows optional written feedback up to 1000 characters', () => {
    const input = { bookingId: '11111111-1111-4111-8111-111111111111', rating: 5, body: '' };
    expect(reviewInput.parse(input).body).toBe('');
    expect(reviewInput.safeParse({ ...input, body: 'a'.repeat(1001) }).success).toBe(false);
    expect(reviewInput.parse({ ...input, body: ' Great service ' }).body).toBe('Great service');
  });
});
