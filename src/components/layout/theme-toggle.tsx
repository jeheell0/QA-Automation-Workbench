"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/theme/theme-provider";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export interface ThemeToggleProps {
  className?: string;
}

/**
 * Accessible Dark/Light theme switcher that persists preference without altering the route.
 */
export function ThemeToggle({ className }: ThemeToggleProps) {
  const { theme, isHydrated, toggleTheme } = useTheme();

  const effectiveTheme = isHydrated ? theme : "dark";
  const nextLabel = effectiveTheme === "dark" ? "Light" : "Dark";
  const ariaLabel = isHydrated
    ? `Switch to ${nextLabel.toLowerCase()} theme (currently ${effectiveTheme})`
    : "Toggle color theme";

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={toggleTheme}
          aria-label={ariaLabel}
          aria-pressed={isHydrated ? effectiveTheme === "light" : undefined}
          className={cn(
            "h-9 gap-1.5 px-2.5 sm:px-3 border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--text-primary)] hover:bg-[var(--surface-secondary)]",
            className,
          )}
        >
          {effectiveTheme === "dark" ? (
            <Sun
              className="h-4 w-4 text-[var(--gold-primary)]"
              aria-hidden="true"
            />
          ) : (
            <Moon
              className="h-4 w-4 text-[var(--primary)]"
              aria-hidden="true"
            />
          )}
          <span className="hidden sm:inline text-xs font-medium">
            {effectiveTheme === "dark" ? "Dark" : "Light"}
          </span>
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom">
        {isHydrated ? `Switch to ${nextLabel} mode` : "Toggle theme"}
      </TooltipContent>
    </Tooltip>
  );
}
