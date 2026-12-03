"use client";

import * as React from "react";
import {
  AlertTriangle,
  ArrowDown,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  FileWarning,
  Loader2,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import {
  detectFormatFromFileName,
  formatFileSize,
} from "@/services/upload";

export type UploadedFileStatus =
  | "selected"
  | "reading"
  | "parsing"
  | "validating"
  | "ready"
  | "needs_attention"
  | "failed";

export interface UploadedFileCardProps {
  fileName: string;
  fileSize: number;
  status: UploadedFileStatus;
  readProgress: number | null;
  statusDetail: string;
  canRetry?: boolean;
  canJumpToRecords?: boolean;
  onRetry?: () => void;
  onJumpToRecords?: () => void;
  onRemove: () => void;
}

const STATUS_META: Record<
  UploadedFileStatus,
  {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badgeClass: string;
    spin?: boolean;
  }
> = {
  selected: {
    label: "Selected",
    icon: FileText,
    badgeClass:
      "border-[var(--status-queued-border)] bg-[var(--status-queued-bg)] text-[var(--status-queued-fg)]",
  },
  reading: {
    label: "Reading",
    icon: Loader2,
    badgeClass:
      "border-[var(--status-running-border)] bg-[var(--status-running-bg)] text-[var(--status-running-fg)]",
    spin: true,
  },
  parsing: {
    label: "Parsing",
    icon: Loader2,
    badgeClass:
      "border-[var(--status-running-border)] bg-[var(--status-running-bg)] text-[var(--status-running-fg)]",
    spin: true,
  },
  validating: {
    label: "Validating",
    icon: Loader2,
    badgeClass:
      "border-[var(--status-running-border)] bg-[var(--status-running-bg)] text-[var(--status-running-fg)]",
    spin: true,
  },
  ready: {
    label: "Ready for review",
    icon: CheckCircle2,
    badgeClass:
      "border-[var(--status-pass-border)] bg-[var(--status-pass-bg)] text-[var(--status-pass-fg)]",
  },
  needs_attention: {
    label: "Needs attention",
    icon: AlertTriangle,
    badgeClass:
      "border-[var(--status-flaky-border)] bg-[var(--status-flaky-bg)] text-[var(--status-flaky-fg)]",
  },
  failed: {
    label: "Failed",
    icon: FileWarning,
    badgeClass:
      "border-[var(--status-fail-border)] bg-[var(--status-fail-bg)] text-[var(--status-fail-fg)]",
  },
};

export function UploadedFileCard({
  fileName,
  fileSize,
  status,
  readProgress,
  statusDetail,
  canRetry = false,
  canJumpToRecords = false,
  onRetry,
  onJumpToRecords,
  onRemove,
}: UploadedFileCardProps) {
  const detectedFormat = detectFormatFromFileName(fileName);
  const meta = STATUS_META[status];
  const StatusIcon = meta.icon;

  const isBusy =
    status === "reading" || status === "parsing" || status === "validating";
  const showMeasurableProgress =
    status === "reading" && readProgress !== null && Number.isFinite(readProgress);

  const FileIcon =
    status === "failed"
      ? FileWarning
      : detectedFormat === "csv"
        ? FileText
        : FileSpreadsheet;

  const fileExtensionLabel = detectedFormat
    ? detectedFormat.toUpperCase()
    : fileName.includes(".")
      ? fileName.split(".").pop()?.toUpperCase() ?? "FILE"
      : "FILE";

  return (
    <div
      className={cn(
        "rounded-xl border bg-[var(--surface-elevated)] p-4 shadow-[var(--card-shadow)] transition-colors sm:p-5",
        status === "failed"
          ? "border-[var(--status-fail-border)]"
          : status === "ready"
            ? "border-[var(--status-pass-border)]/70"
            : status === "needs_attention"
              ? "border-[var(--status-flaky-border)]/70"
              : "border-[var(--border-subtle)]",
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-1 items-start gap-3.5 sm:items-center">
          <span
            className={cn(
              "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border",
              status === "failed"
                ? "border-[var(--status-fail-border)] bg-[var(--status-fail-bg)] text-[var(--status-fail-fg)]"
                : "border-[var(--nav-active-border)] bg-[var(--nav-active-bg)] text-[var(--nav-active-fg)]",
            )}
          >
            <FileIcon className="h-5 w-5" aria-hidden="true" />
          </span>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p
                title={fileName}
                className="max-w-full truncate text-sm font-semibold text-[var(--text-primary)] sm:text-base"
              >
                {fileName}
              </p>
              <Badge variant="muted" className="shrink-0 font-mono text-[11px]">
                {fileExtensionLabel}
              </Badge>
            </div>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--text-secondary)]">
              <span className="font-mono text-[var(--text-primary)]">
                {formatFileSize(fileSize)}
              </span>
              <span aria-hidden="true" className="text-[var(--text-muted)]">
                ·
              </span>
              <span>{statusDetail}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 sm:shrink-0 sm:justify-end">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium",
              meta.badgeClass,
            )}
            aria-label={`File status: ${meta.label}`}
          >
            <StatusIcon
              className={cn("h-3.5 w-3.5 shrink-0", meta.spin && "animate-spin")}
              aria-hidden="true"
            />
            <span>{meta.label}</span>
          </span>

          <div className="flex items-center gap-1.5">
            {status === "failed" && canRetry && onRetry ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={onRetry}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry
              </Button>
            ) : null}

            {(status === "ready" || status === "needs_attention") &&
            canJumpToRecords &&
            onJumpToRecords ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onJumpToRecords}
              >
                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                Preview
              </Button>
            ) : null}

            <Tooltip>
              <TooltipTrigger asChild>
                <IconButton
                  size="icon-sm"
                  variant="ghost"
                  disabled={isBusy}
                  onClick={onRemove}
                  aria-label="Remove selected file and start over"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </IconButton>
              </TooltipTrigger>
              <TooltipContent side="top">Remove file</TooltipContent>
            </Tooltip>
          </div>
        </div>
      </div>

      {showMeasurableProgress ? (
        <div className="mt-3.5 space-y-1.5 border-t border-[var(--border-subtle)]/70 pt-3">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>Reading file bytes locally...</span>
            <span className="font-mono font-medium text-[var(--text-primary)]">
              {readProgress}%
            </span>
          </div>
          <Progress
            value={readProgress}
            aria-label="Local file reading progress"
          />
        </div>
      ) : null}
    </div>
  );
}
