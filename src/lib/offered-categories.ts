// The types of service a provider says they offer (top-level categories). The first one is the main service.
export const MAX_OFFERED_CATEGORIES = 8;

/** Adds or removes one category, keeping the order they were picked in. Extra picks beyond the limit are ignored. */
export function toggleOffered(selected: readonly string[], slug: string): string[] {
  if (selected.includes(slug)) return selected.filter((s) => s !== slug);
  if (selected.length >= MAX_OFFERED_CATEGORIES) return [...selected];
  return [...selected, slug];
}

/** Offered categories that customers can't find the provider under yet, because no visible service sits in them. */
export function offeredWithoutServices<T extends { slug: string }>(
  offered: readonly T[],
  activeServiceCategorySlugs: readonly string[],
): T[] {
  const covered = new Set(activeServiceCategorySlugs);
  return offered.filter((c) => !covered.has(c.slug));
}
