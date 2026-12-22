import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ImagePlus, X } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Field, FormError, inputClass, OptionSelect } from "@/components/forms/Field";
import { Button } from "@/components/ui/button";
import {
  campaignDays, creativePreviewQuery, placementInfo, placementsFor, quoteCampaign, saveCampaign, todayIso,
  uploadCreative, type AdPlacement, type AdPrice, type AdvertiserType, type Campaign,
} from "@/lib/ads";
import type { Category } from "@/lib/marketplace";
import { formatMoney } from "@/lib/pricing";
import { cn } from "@/lib/utils";

const ANY = "__any";

export function CampaignForm({
  userId, advertiserType, prices, categories, cities, existing, onSaved,
}: {
  userId: string;
  advertiserType: AdvertiserType;
  prices: AdPrice[];
  categories: Category[];
  cities: { slug: string; name: string }[];
  existing?: Campaign | undefined;
  onSaved: (campaignId: string) => void;
}) {
  const queryClient = useQueryClient();
  const onSale = placementsFor(advertiserType)
    .map((info) => ({ info, price: prices.find((p) => p.placement === info.value) }))
    .filter((o) => o.price?.is_enabled && o.price.price_per_day_minor !== null);

  const [placement, setPlacement] = useState<AdPlacement | "">(existing?.placement ?? onSale[0]?.info.value ?? "");
  const [name, setName] = useState(existing?.name ?? "");
  const [headline, setHeadline] = useState(existing?.headline ?? "");
  const [body, setBody] = useState(existing?.body ?? "");
  const [cta, setCta] = useState(existing?.cta_label ?? "");
  const [imagePath, setImagePath] = useState<string | null>(existing?.image_path ?? null);
  const [url, setUrl] = useState(existing?.destination_url ?? "");
  const [category, setCategory] = useState(existing?.category?.slug ?? ANY);
  const [city, setCity] = useState(existing?.city?.slug ?? ANY);
  const [keywords, setKeywords] = useState(existing?.keywords.join(", ") ?? "");
  const [start, setStart] = useState(existing && existing.start_date >= todayIso() ? existing.start_date : todayIso());
  const [end, setEnd] = useState(existing && existing.end_date >= todayIso() ? existing.end_date : "");
  const [error, setError] = useState<string | null>(null);

  const preview = useQuery(creativePreviewQuery(imagePath));
  const upload = useMutation({
    mutationFn: (file: File) => uploadCreative(userId, file),
    onSuccess: (path) => setImagePath(path),
    onError: (e) => setError(e instanceof Error ? e.message : "We couldn’t upload that picture."),
  });
  const save = useMutation({
    mutationFn: saveCampaign,
    onSuccess: async (id) => {
      await queryClient.invalidateQueries({ queryKey: ["ads", "campaigns"] });
      onSaved(id);
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Something went wrong. Please try again."),
  });

  if (onSale.length === 0 || placement === "") {
    return (
      <div className="rounded-3xl border border-dashed p-8 text-center">
        <p className="text-lg font-semibold">Advertising isn’t on sale yet</p>
        <p className="mt-1 text-muted-foreground">
          BUSTOP hasn’t published prices for {advertiserType === "external" ? "banners and offers" : "ads"} yet. Check back soon.
        </p>
      </div>
    );
  }

  const info = placementInfo(placement);
  const price = prices.find((p) => p.placement === placement);
  const days = campaignDays(start, end);
  const total = quoteCampaign(price?.price_per_day_minor ?? null, start, end);
  const isBusiness = advertiserType === "business";

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) return setError("Give this campaign a name so you can find it later.");
    if (headline.trim().length < 2) return setError("Enter a headline.");
    if (!isBusiness && !/^https:\/\/\S+$/.test(url.trim())) return setError("Enter the web address customers should open, starting with https://");
    if (info.category === "required" && category === ANY) return setError("Choose the service category this ad appears in.");
    if (!price || days === 0) return setError("Choose a start and end date.");
    if (days < price.min_days || days > price.max_days) {
      return setError(`This ad type runs for ${price.min_days} to ${price.max_days} days.`);
    }
    save.mutate({
      campaignId: existing?.id,
      placement: info.value,
      name: name.trim(),
      headline: headline.trim(),
      body: info.usesCopy ? body : "",
      ctaLabel: info.usesCopy ? cta : "",
      imagePath: info.usesCopy ? imagePath : null,
      destinationUrl: isBusiness ? "" : url,
      categorySlug: category === ANY ? null : category,
      citySlug: city === ANY ? null : city,
      keywords: info.usesKeywords ? keywords.split(",").map((k) => k.trim()).filter(Boolean) : [],
      startDate: start,
      endDate: end,
    });
  }

  const textarea = cn(inputClass, "h-auto min-h-24 py-3");

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-5">
      <section className="grid gap-4 rounded-3xl border bg-card p-5 shadow-card">
        <Field label="Ad type" htmlFor="ad-placement" hint={info.where}>
          <OptionSelect
            id="ad-placement"
            value={placement}
            onChange={(v) => setPlacement(v as AdPlacement)}
            placeholder="Choose an ad type"
            options={onSale.map((o) => ({
              value: o.info.value,
              label: `${o.info.label} · ${formatMoney(Number(o.price?.price_per_day_minor ?? 0), o.price?.currency_code ?? "")} a day`,
            }))}
          />
        </Field>
        <Field label="Campaign name" htmlFor="ad-name" hint="Only you and BUSTOP see this.">
          <input id="ad-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className={inputClass} />
        </Field>
      </section>

      <section className="grid gap-4 rounded-3xl border bg-card p-5 shadow-card">
        <h2 className="text-xl font-bold">What customers see</h2>
        <Field
          label="Headline"
          htmlFor="ad-headline"
          hint={info.usesCopy ? "Up to 70 characters." : "Shown on your business card, up to 70 characters."}
        >
          <input id="ad-headline" value={headline} onChange={(e) => setHeadline(e.target.value)} maxLength={70} className={inputClass} />
        </Field>
        {info.usesCopy ? (
          <>
            <Field label="Supporting text" htmlFor="ad-body" hint="Optional, up to 160 characters.">
              <textarea id="ad-body" value={body} onChange={(e) => setBody(e.target.value)} maxLength={160} className={textarea} />
            </Field>
            <Field label="Button text" htmlFor="ad-cta" hint="Optional, for example “Book now”.">
              <input id="ad-cta" value={cta} onChange={(e) => setCta(e.target.value)} maxLength={24} className={inputClass} />
            </Field>
            <div className="grid gap-1.5">
              <span className="text-sm font-semibold">Picture</span>
              {imagePath ? (
                <div className="flex items-center gap-3">
                  {preview.data ? <img src={preview.data} alt="Your ad picture" className="size-20 rounded-2xl object-cover" /> : <span className="size-20 rounded-2xl bg-secondary" />}
                  <Button type="button" variant="outline" className="rounded-full" onClick={() => setImagePath(null)}>
                    <X className="size-4" aria-hidden="true" /> Remove picture
                  </Button>
                </div>
              ) : (
                <label className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed bg-card px-4 text-sm font-semibold hover:bg-accent">
                  <ImagePlus className="size-4" aria-hidden="true" />
                  {upload.isPending ? "Uploading…" : "Upload a picture"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    disabled={upload.isPending}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (file) {
                        setError(null);
                        upload.mutate(file);
                      }
                    }}
                  />
                </label>
              )}
              <p className="text-sm text-muted-foreground">Optional. JPG, PNG or WebP, up to 2 MB.</p>
            </div>
          </>
        ) : null}
        {isBusiness ? (
          <p className="rounded-2xl bg-surface px-4 py-3 text-sm text-muted-foreground">
            Customers who tap this ad open your business page on BUSTOP.
          </p>
        ) : (
          <Field label="Where the ad leads" htmlFor="ad-url" hint="The web page customers open when they tap your ad.">
            <input id="ad-url" type="url" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} maxLength={500} placeholder="https://" className={inputClass} />
          </Field>
        )}
      </section>

      <section className="grid gap-4 rounded-3xl border bg-card p-5 shadow-card">
        <h2 className="text-xl font-bold">Who sees it</h2>
        <Field
          label="Service category"
          htmlFor="ad-category"
          hint={info.category === "required" ? "Your business appears at the top of this category." : "Optional. Leave on “Any service” to reach everyone."}
        >
          <OptionSelect
            id="ad-category"
            value={category}
            onChange={setCategory}
            placeholder="Choose a service"
            options={[
              ...(info.category === "required" ? [] : [{ value: ANY, label: "Any service" }]),
              ...categories.filter((c) => c.parent_id === null).map((c) => ({ value: c.slug, label: c.name })),
            ]}
          />
        </Field>
        <Field label="City" htmlFor="ad-city" hint="Optional. Customers browsing without a city still see the ad.">
          <OptionSelect
            id="ad-city"
            value={city}
            onChange={setCity}
            placeholder="Choose a city"
            options={[{ value: ANY, label: "Every city" }, ...cities.map((c) => ({ value: c.slug, label: c.name }))]}
          />
        </Field>
        {info.usesKeywords ? (
          <Field label="Search words" htmlFor="ad-keywords" hint="Up to 8, separated by commas. Leave empty to appear on every search.">
            <input id="ad-keywords" value={keywords} onChange={(e) => setKeywords(e.target.value)} maxLength={260} placeholder="massage, facial, spa" className={inputClass} />
          </Field>
        ) : null}
      </section>

      <section className="grid gap-4 rounded-3xl border bg-card p-5 shadow-card">
        <h2 className="text-xl font-bold">When it runs</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="First day" htmlFor="ad-start">
            <input id="ad-start" type="date" min={todayIso()} value={start} onChange={(e) => setStart(e.target.value)} className={cn(inputClass, "min-w-0")} />
          </Field>
          <Field label="Last day" htmlFor="ad-end" hint={price ? `${price.min_days} to ${price.max_days} days.` : undefined}>
            <input id="ad-end" type="date" min={start || todayIso()} value={end} onChange={(e) => setEnd(e.target.value)} className={cn(inputClass, "min-w-0")} />
          </Field>
        </div>
        <div className="flex items-center justify-between gap-4 rounded-2xl bg-surface px-4 py-3" data-testid="ad-cost">
          <span className="text-sm text-muted-foreground">
            {days > 0 && price?.price_per_day_minor != null
              ? `${days} ${days === 1 ? "day" : "days"} × ${formatMoney(Number(price.price_per_day_minor), price.currency_code)}`
              : "Choose your dates to see the cost"}
          </span>
          <span className="font-display text-xl font-extrabold">
            {total !== null && price ? formatMoney(total, price.currency_code) : "—"}
          </span>
        </div>
        <p className="text-sm text-muted-foreground">
          BUSTOP reviews every ad before it runs. You pay only after it is approved, and it starts once payment is confirmed.
        </p>
      </section>

      <FormError message={error} />
      <Button type="submit" disabled={save.isPending || upload.isPending} className="h-12 rounded-full text-base">
        {save.isPending ? "Sending…" : existing ? "Save and send for review" : "Send for review"}
      </Button>
    </form>
  );
}
