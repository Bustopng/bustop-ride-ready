import { MapPin } from "lucide-react";

import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

const ALL = "__all";

export function CitySelect({
  cities,
  value,
  onChange,
  className,
}: {
  cities: { slug: string; name: string; region: string | null }[];
  value: string | undefined;
  onChange: (slug: string | undefined) => void;
  className?: string;
}) {
  return (
    <Select value={value ?? ALL} onValueChange={(v) => onChange(v === ALL ? undefined : v)}>
      <SelectTrigger aria-label="City" className={cn("h-11 gap-2 rounded-full bg-card px-4 font-medium", className)}>
        <MapPin className="size-4 shrink-0" aria-hidden="true" />
        <SelectValue>{cities.find((c) => c.slug === value)?.name ?? "All of Nigeria"}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>All of Nigeria</SelectItem>
        {cities.map((c) => (
          <SelectItem key={c.slug} value={c.slug}>
            {c.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
