import { ArchitectureBoundaryPanel } from "@/features/dashboard/architecture-boundary-panel";
import { DashboardHero } from "@/features/dashboard/dashboard-hero";
import { ReadinessIndicators } from "@/features/dashboard/readiness-indicators";
import { ServiceBoundariesPanel } from "@/features/dashboard/service-boundaries-panel";
import { StatusTokensPanel } from "@/features/dashboard/status-tokens-panel";

/**
 * Task 2 Dashboard composition preserving Task 1 boundaries while adding
 * honest readiness indicators and theme-aware layout structure.
 */
export function WorkbenchOverview() {
  return (
    <div className="space-y-6 sm:space-y-8">
      <DashboardHero />
      <ReadinessIndicators />
      <ArchitectureBoundaryPanel />
      <div className="grid gap-6 md:grid-cols-2">
        <StatusTokensPanel />
        <ServiceBoundariesPanel />
      </div>
    </div>
  );
}
