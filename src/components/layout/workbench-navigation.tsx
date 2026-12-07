"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  FileSpreadsheet,
  History,
  LayoutDashboard,
  LogIn,
  ShieldCheck,
} from "lucide-react";
import { useAuthSession } from "@/features/auth/auth-context";
import { APP_ROUTES } from "@/lib/constants";
import { cn } from "@/lib/utils";

export interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  matchPrefix?: boolean;
}

export const WORKBENCH_NAV_ITEMS: readonly NavItem[] = [
  {
    href: APP_ROUTES.dashboard,
    label: "Dashboard",
    icon: LayoutDashboard,
    matchPrefix: false,
  },
  {
    href: APP_ROUTES.upload,
    label: "Upload",
    icon: FileSpreadsheet,
    matchPrefix: true,
  },
  {
    href: APP_ROUTES.history,
    label: "History",
    icon: History,
    matchPrefix: true,
  },
  {
    href: APP_ROUTES.login,
    label: "Login",
    icon: LogIn,
    matchPrefix: false,
  },
] as const;

const ADMIN_NAV_ITEMS: readonly NavItem[] = [
  {
    href: "/admin",
    label: "Admin Dashboard",
    icon: ShieldCheck,
  },
];

export interface WorkbenchNavigationProps {
  orientation?: "horizontal" | "vertical";
  onNavigate?: () => void;
  className?: string;
}

export function WorkbenchNavigation({
  orientation = "horizontal",
  onNavigate,
  className,
}: WorkbenchNavigationProps) {
  const pathname = usePathname();
  const { session } = useAuthSession();
  const navItems =
    session.status === "authenticated" && session.user.role === "admin"
      ? ADMIN_NAV_ITEMS
      : WORKBENCH_NAV_ITEMS;
  const isVertical = orientation === "vertical";

  return (
    <nav
      aria-label="Workbench navigation"
      className={cn(
        isVertical ? "flex flex-col gap-1" : "flex items-center gap-1",
        className,
      )}
    >
      {navItems.map((item) => {
        const isActive = item.matchPrefix
          ? pathname === item.href || pathname.startsWith(`${item.href}/`)
          : pathname === item.href;
        const Icon = item.icon;

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "relative inline-flex items-center gap-2 rounded-lg border text-sm transition-colors",
              isVertical ? "w-full px-3 py-2.5" : "px-3 py-1.5",
              isActive
                ? "border-[var(--nav-active-border)] bg-[var(--nav-active-bg)] font-semibold text-[var(--nav-active-fg)]"
                : "border-transparent font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)]",
            )}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{item.label}</span>
            {isActive ? (
              <span
                aria-hidden="true"
                className={cn(
                  "rounded-full bg-[var(--gold-primary)]",
                  isVertical
                    ? "ml-auto h-2 w-2"
                    : "h-1.5 w-1.5",
                )}
              />
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
