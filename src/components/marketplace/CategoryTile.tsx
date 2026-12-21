import { Link } from "@tanstack/react-router";

import { CategoryIcon } from "@/components/marketplace/CategoryIcon";
import type { Category } from "@/lib/marketplace";
import { cn } from "@/lib/utils";

export function CategoryTile({
  category,
  eager = false,
  className,
}: {
  category: Category;
  eager?: boolean;
  className?: string;
}) {
  return (
    <Link
      to="/categories/$slug"
      params={{ slug: category.slug }}
      className={cn(
        "group relative block aspect-[4/5] overflow-hidden rounded-3xl bg-secondary shadow-card",
        className,
      )}
    >
      {category.image_url ? (
        <img
          src={category.image_url}
          alt=""
          loading={eager ? "eager" : "lazy"}
          className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      ) : null}
      <div className="absolute inset-0 bg-linear-to-t from-primary/85 via-primary/15 to-transparent" />
      <span className="absolute left-3 top-3 flex size-9 items-center justify-center rounded-full bg-brand text-brand-foreground">
        <CategoryIcon icon={category.icon} className="size-4.5" />
      </span>
      <span className="absolute inset-x-3 bottom-3 font-display text-base font-bold leading-tight text-primary-foreground">
        {category.name}
      </span>
    </Link>
  );
}
