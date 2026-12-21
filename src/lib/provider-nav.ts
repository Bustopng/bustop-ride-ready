import {
  BarChart3, CalendarCheck, CalendarDays, LayoutDashboard, MessageCircle, Settings, Tags, Users,
  UsersRound, type LucideIcon,
} from "lucide-react";

export type ProviderSection = {
  slug: string;
  label: string;
  icon: LucideIcon;
  summary: string;
};

// Sections of the provider space, after Overview. Order matches the provider navigation.
export const PROVIDER_SECTIONS: ProviderSection[] = [
  { slug: "bookings", label: "Bookings", icon: CalendarCheck, summary: "Accept, decline and keep track of every booking request in one place." },
  { slug: "calendar", label: "Calendar", icon: CalendarDays, summary: "Set your working hours and see your day, week and month at a glance." },
  { slug: "services", label: "Services", icon: Tags, summary: "List what you offer with fixed, hourly, starting-from or quote-based prices." },
  { slug: "staff", label: "Staff", icon: UsersRound, summary: "Add team members, set their schedules and assign bookings to them." },
  { slug: "customers", label: "Customers", icon: Users, summary: "See who books you, how often, and their booking history." },
  { slug: "messages", label: "Messages", icon: MessageCircle, summary: "Chat with customers about their bookings." },
  { slug: "earnings", label: "Earnings", icon: BarChart3, summary: "Follow your earnings, BUSTOP commission and payouts for completed bookings." },
  { slug: "settings", label: "Business Settings", icon: Settings, summary: "Manage your profile, branches, service areas, travel fees and subscription." },
];

export const PROVIDER_OVERVIEW = { label: "Overview", icon: LayoutDashboard };
