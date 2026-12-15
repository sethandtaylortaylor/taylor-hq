"use client";

import { CalendarDays, Home, Users, Wallet } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/", label: "Home", icon: Home, test: "nav-home" },
  { href: "/today", label: "Today", icon: CalendarDays, test: "nav-today" },
  { href: "/money", label: "Money", icon: Wallet, test: "nav-money" },
  { href: "/family", label: "Family", icon: Users, test: "nav-family" },
];

export function Nav() {
  const path = usePathname();
  return (
    <nav className="pill" aria-label="Primary">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const current = tab.href === "/" ? path === "/" : path.startsWith(tab.href);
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
