import { useSuspenseQuery } from '@tanstack/react-query';
import { getRouteApi, Link } from '@tanstack/react-router';
import { BadgeCheck, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { providerReviewsQuery, REVIEW_PAGE_SIZE } from '@/lib/reviews';
const route = getRouteApi('/providers/$slug');

export function ProviderReviews({ providerId, services, isSample }: {
  providerId: string; services: { id: string; name: string }[]; isSample: boolean;
}) {
  const { slug } = route.useParams();
  const search = route.useSearch();
  const page = search.reviewPage ?? 1;
  const { data } = useSuspenseQuery(providerReviewsQuery(providerId, search.reviewService, page));
  return <section className="mt-8" aria-labelledby="customer-reviews-heading">
    <h2 id="customer-reviews-heading" className="text-2xl font-bold">Reviews from completed bookings</h2>
    <p className="mt-2 text-sm text-muted-foreground">Real service experiences, not generic business ratings. Each review names the service booked.</p>
    {!isSample && services.length > 1 ? <div className="mt-4 flex flex-wrap gap-2" aria-label="Filter reviews by service">
      <Button asChild variant={!search.reviewService ? 'default' : 'outline'} className="rounded-full"><Link to="/providers/$slug" params={{ slug }} search={{ reviewPage: 1 }}>All services</Link></Button>
      {services.map((s) => <Button asChild key={s.id} variant={search.reviewService === s.id ? 'default' : 'outline'} className="h-auto min-h-10 max-w-full rounded-full whitespace-normal text-left"><Link to="/providers/$slug" params={{ slug }} search={{ reviewService: s.id, reviewPage: 1 }}>{s.name}</Link></Button>)}
    </div> : null}
    {data.reviews.length === 0 ? <div className="mt-4 rounded-3xl border bg-card p-5"><p className="font-semibold">{isSample ? 'Sample listing — no customer reviews' : search.reviewService ? 'No reviews for this service yet' : 'Be the first to share a service experience'}</p><p className="mt-1 text-sm text-muted-foreground">{isSample ? 'Any sample rating shown is illustrative, not feedback from completed bookings.' : 'After your booking is completed, you can rate the service from your booking details.'}</p></div> : <ul className="mt-4 grid gap-3">
      {data.reviews.map((r) => <li key={r.id} className="rounded-3xl border bg-card p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2"><p className="inline-flex items-center gap-1 font-bold"><Star className="size-4 fill-brand text-brand" aria-hidden="true" />{r.rating} / 5</p><time dateTime={r.created_at} className="text-xs text-muted-foreground">{new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(r.created_at))}</time></div>
        <h3 className="mt-3 font-bold">{r.service_name}</h3>
        <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-verified"><BadgeCheck className="size-3.5" aria-hidden="true" /> Completed booking · BUSTOP customer</p>
        {r.body ? <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed">{r.body}</p> : null}
      </li>)}
    </ul>}
    {page > 1 || data.total > page * REVIEW_PAGE_SIZE ? <nav className="mt-4 flex gap-2" aria-label="Review pages">
      {page > 1 ? <Button asChild variant="outline" className="rounded-full"><Link to="/providers/$slug" params={{ slug }} search={{ ...search, reviewPage: page - 1 }}>Previous reviews</Link></Button> : null}
      {data.total > page * REVIEW_PAGE_SIZE ? <Button asChild variant="outline" className="rounded-full"><Link to="/providers/$slug" params={{ slug }} search={{ ...search, reviewPage: page + 1 }}>More reviews</Link></Button> : null}
    </nav> : null}
  </section>;
}
