import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { CustomerShell } from "@/components/layout/CustomerShell";
import { RouteError, RouteNotFound } from "@/components/layout/RouteStates";
import { CategoryTile } from "@/components/marketplace/CategoryTile";
import { categoriesQuery } from "@/lib/marketplace";

export const Route = createFileRoute("/categories/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(categoriesQuery),
  head: () => ({
    meta: [
      { title: "All services | BUSTOP" },
      {
        name: "description",
        content:
          "Browse every service on BUSTOP: hair and beauty, cleaning, laundry, plumbing, electrical, AC, car wash, events, tutoring and more.",
      },
      { property: "og:title", content: "All services | BUSTOP" },
      { property: "og:description", content: "Browse every service you can book on BUSTOP." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CategoriesPage,
  errorComponent: RouteError,
  notFoundComponent: () => <RouteNotFound title="Page not found" />,
});

function CategoriesPage() {
  const { data: categories } = useSuspenseQuery(categoriesQuery);
  const top = categories.filter((c) => c.parent_id === null);
  return (
    <CustomerShell>
      <div className="mx-auto max-w-6xl px-4 py-5 md:py-10">
        <h1 className="text-3xl font-extrabold md:text-4xl">All services</h1>
        <p className="mt-2 text-muted-foreground">Pick a category to see providers near you.</p>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {top.map((c, i) => (
            <CategoryTile key={c.id} category={c} eager={i < 4} />
          ))}
        </div>
      </div>
    </CustomerShell>
  );
}
