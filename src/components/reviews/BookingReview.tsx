import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Star, BadgeCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { FormError, inputClass } from '@/components/forms/Field';
import { bookingReviewQuery, submitReview } from '@/lib/reviews';
import { cn } from '@/lib/utils';

const LABELS = ['Poor', 'Fair', 'Good', 'Very good', 'Excellent'];
export function BookingReview({ bookingId, userId, serviceName, businessName }: {
  bookingId: string; userId: string; serviceName: string; businessName: string;
}) {
  const queryClient = useQueryClient();
  const existing = useQuery(bookingReviewQuery(bookingId, userId));
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: submitReview,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['reviews'] }),
        queryClient.invalidateQueries({ queryKey: ['providers'] }),
      ]);
      toast.success('Your service review is published');
    },
    onError: (e) => setError(e instanceof Error ? e.message : 'Please try again.'),
  });
  function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!rating) return setError('Choose a star rating for this service.');
    save.mutate({ bookingId, rating, body });
  }
  return <section className="mt-6 rounded-3xl border bg-card p-5 shadow-card" aria-labelledby="review-heading">
    <div className="flex items-center gap-2 text-xs font-semibold text-verified"><BadgeCheck className="size-4" aria-hidden="true" /> Completed BUSTOP booking</div>
    <h2 id="review-heading" className="mt-2 text-xl font-bold">{existing.data ? 'Your service review' : `How was ${serviceName}?`}</h2>
    <p className="mt-1 text-sm text-muted-foreground">{serviceName} · {businessName}</p>
    {existing.isPending ? <p className="mt-4 text-sm" role="status">Loading your review…</p> : existing.error ? <div className="mt-4"><FormError message={existing.error.message} /><Button variant="outline" onClick={() => void existing.refetch()}>Retry review</Button></div> : existing.data ? <div className="mt-4">
      <p className="font-semibold text-brand">{existing.data.rating} / 5 stars</p>
      {existing.data.body ? <p className="mt-2 whitespace-pre-wrap break-words">{existing.data.body}</p> : null}
      <p className="mt-3 text-xs text-muted-foreground">Published for {existing.data.service_name}. Thank you for helping others choose.</p>
    </div> : <form onSubmit={submit} className="mt-4 grid gap-4">
      <fieldset disabled={save.isPending}>
        <legend className="text-sm font-semibold">Rate this service</legend>
        <div className="mt-2 flex gap-2">
          {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" aria-label={`${n} ${n === 1 ? 'star' : 'stars'} — ${LABELS[n - 1]}`} aria-pressed={rating === n} onClick={() => setRating(n)} className="flex size-11 items-center justify-center rounded-xl bg-secondary focus-visible:outline-2 focus-visible:outline-ring">
            <Star className={cn('size-7', rating >= n ? 'fill-brand text-brand' : 'text-muted-foreground')} aria-hidden="true" />
          </button>)}
        </div>
        <p className="mt-2 min-h-5 text-sm font-semibold" aria-live="polite">{rating ? LABELS[rating - 1] : 'Choose 1–5 stars'}</p>
      </fieldset>
      <label className="grid gap-2 text-sm font-semibold">What should others know about {serviceName}?
        <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} disabled={save.isPending} className={cn(inputClass, 'min-h-28 resize-y py-3 font-normal')} placeholder="Optional: tell others about the quality of this service, what went well, or what could improve." />
      </label>
      <p className="text-xs text-muted-foreground">Your stars, feedback and booked service will be public. Don’t include phone numbers, addresses or other private details. One review per booking.</p>
      <FormError message={error} />
      <Button type="submit" disabled={save.isPending} className="h-12 rounded-full">{save.isPending ? 'Publishing…' : 'Publish service review'}</Button>
    </form>}
  </section>;
}
