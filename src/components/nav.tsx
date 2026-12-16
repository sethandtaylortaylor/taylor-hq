"use client";

import { CalendarDays, Sun, ListChecks, Ellipsis, Wallet } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/", label: "Today", icon: Sun, test: "nav-home" },
  { href: "/today?view=week", label: "Calendar", icon: CalendarDays, test: "nav-today" },
  { href: "/money?view=budget", label: "Money", icon: Wallet, test: "nav-money" },
  { href: "/family/lists", label: "Lists", icon: ListChecks, test: "nav-lists" },
  { href: "/family", label: "More", icon: Ellipsis, test: "nav-family" },
];

export function Nav() {
  const path = usePathname();
  return (
    <nav className="pill" aria-label="Primary">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const current = tab.href === "/" ? path === "/" : tab.href === "/family" ? !path.startsWith("/family/lists") && (path.startsWith("/family") || path === "/profile") : path.startsWith(tab.href.split("?")[0]!);
        return (
          <Link key={tab.href} href={tab.href} aria-current={current ? "page" : undefined} data-testid={tab.test} aria-label={tab.label}>
            <Icon size={22} strokeWidth={1.75} aria-hidden />
            <span>{tab.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
