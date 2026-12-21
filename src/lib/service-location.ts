// Where a service is delivered. Shared by search filters and provider pages.
export type ServiceLocationType = "at_provider" | "at_customer" | "both" | "pickup_delivery";
export type LocationFilter = "at_provider" | "at_customer" | "pickup_delivery";

export const LOCATION_FILTERS: { value: LocationFilter; label: string; hint: string }[] = [
  { value: "at_provider", label: "I'll visit", hint: "Go to the provider's shop or studio" },
  { value: "at_customer", label: "Home service", hint: "The provider comes to you" },
  { value: "pickup_delivery", label: "Pickup and delivery", hint: "Collected from you and returned" },
];

export function isLocationFilter(value: string | undefined): value is LocationFilter {
  return value === "at_provider" || value === "at_customer" || value === "pickup_delivery";
}

export function locationLabels(type: ServiceLocationType): string[] {
  if (type === "both") return ["Visit the provider", "Home service"];
  if (type === "at_customer") return ["Home service"];
  if (type === "pickup_delivery") return ["Pickup and delivery"];
  return ["Visit the provider"];
}
