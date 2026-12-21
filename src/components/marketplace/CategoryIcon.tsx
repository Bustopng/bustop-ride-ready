import {
  Briefcase, Bug, Camera, Car, Dumbbell, Flower2, GraduationCap, Hammer, Leaf, PartyPopper,
  Scissors, Shirt, Sparkles, SprayCan, Truck, Wind, Wrench, Zap, type LucideIcon,
} from "lucide-react";

// Categories are managed as data; each stores an icon key. Unknown keys fall back to a neutral icon.
const icons: Record<string, LucideIcon> = {
  sparkles: Sparkles, scissors: Scissors, flower: Flower2, "spray-can": SprayCan, shirt: Shirt,
  wrench: Wrench, zap: Zap, wind: Wind, hammer: Hammer, car: Car, truck: Truck, camera: Camera,
  "party-popper": PartyPopper, leaf: Leaf, bug: Bug, dumbbell: Dumbbell,
  "graduation-cap": GraduationCap, briefcase: Briefcase,
};

export function CategoryIcon({ icon, className }: { icon: string | null; className?: string }) {
  const Icon = (icon ? icons[icon] : undefined) ?? Briefcase;
  return <Icon className={className} aria-hidden="true" />;
}
