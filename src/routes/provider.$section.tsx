import { createFileRoute, Link, notFound } from "@tanstack/react-router";

import { PROVIDER_SECTIONS } from "@/lib/provider-nav";

export const Route = createFileRoute("/provider/$section")({
  loader: ({ params }) => {
    const section = PROVIDER_SECTIONS.find((s) => s.slug === params.section);
    if (!section) throw notFound();
    return { label: section.label, summary: section.summary };
  },
  head: ({ loaderData }) => {
    const label = loaderData?.label ?? "Provider space";
    const description = loaderData?.summary ?? "Manage your service business on BUSTOP.";
    return {
      meta: [
        { title: `${label} | BUSTOP for providers` },
        { name: "description", content: description },
        { property: "og:title", content: `${label} | BUSTOP for providers` },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "robots", content: "noindex" },
      ],
    };
  },
  component: ProviderSectionPage,
  errorComponent: () => (
    <div className="px-4 py-20 text-center">
      <h1 className="text-2xl font-bold">We couldn't load this</h1>
      <Link to="/provider" className="mt-4 inline-block font-semibold underline">
        Back to Overview
      </Link>
    </div>
  ),
  notFoundComponent: () => (
    <div className="px-4 py-20 text-center">
      <h1 className="text-2xl font-bold">That section doesn't exist</h1>
      <Link to="/provider" className="mt-4 inline-block font-semibold underline">
        Back to Overview
      </Link>
    </div>
  ),
});

function ProviderSectionPage() {
  const { section: slug } = Route.useParams();
  const section = PROVIDER_SECTIONS.find((s) => s.slug === slug);
  if (!section) return null;
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-16 text-center md:py-28">
      <div className="flex size-16 items-center justify-center rounded-3xl bg-brand-soft">
        <section.icon className="size-7" aria-hidden="true" />
      </div>
      <h1 className="mt-6 text-3xl font-extrabold">{section.label}</h1>
      <p className="mt-2 text-muted-foreground">{section.summary}</p>
      <p className="mt-6 rounded-full bg-secondary px-4 py-2 text-sm font-semibold">
        Available when provider sign-up opens
      </p>
    </div>
  );
}
