"use client";

import * as React from "react";
import { Shield, Upload, UploadCloud } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  ACCEPTED_IMPORT_EXTENSIONS,
  MAX_WORKBOOK_FILE_BYTES,
} from "@/lib/import-constants";
import { cn } from "@/lib/utils";
import { formatFileSize } from "@/services/upload";

export interface FileDropzoneProps {
  hasSelectedFile: boolean;
  hasError: boolean;
  isParsing: boolean;
  onFileSelected: (file: File) => void;
}

export function FileDropzone({
  hasSelectedFile,
  hasError,
  isParsing,
  onFileSelected,
}: FileDropzoneProps) {
  const inputId = React.useId();
  const headingId = React.useId();
  const hintId = React.useId();
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = React.useState(false);

  const openFilePicker = () => {
    if (!isParsing) {
      inputRef.current?.click();
    }
  };

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      onFileSelected(file);
    }
    // Reset value so re-selecting the same file after removal still triggers onChange
    event.target.value = "";
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isParsing && !isDragging) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setIsDragging(false);
    }
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    if (isParsing) {
      return;
    }
    const file = event.dataTransfer.files?.[0];
    if (file) {
      onFileSelected(file);
    }
  };

  return (
    <div
      role="region"
      aria-labelledby={headingId}
      aria-busy={isParsing}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={openFilePicker}
      className={cn(
        "group relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 text-center transition-colors focus-within:border-[var(--ring)] focus-within:ring-2 focus-within:ring-[var(--ring)]/30",
        hasSelectedFile ? "py-7 sm:px-8 sm:py-8" : "py-10 sm:px-10 sm:py-14",
        isParsing && "cursor-wait opacity-85",
        isDragging
          ? "border-[var(--primary)] bg-[var(--nav-active-bg)]/50"
          : hasError
            ? "border-[var(--status-fail-border)] bg-[var(--surface-elevated)] hover:border-[var(--primary)]/70"
            : "border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:border-[var(--primary)]/70 hover:bg-[var(--surface-secondary)]/45",
      )}
    >
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={ACCEPTED_IMPORT_EXTENSIONS.join(",")}
        onChange={handleInputChange}
        disabled={isParsing}
        className="sr-only"
        aria-labelledby={headingId}
        aria-describedby={hintId}
      />

      <div className="flex max-w-lg flex-col items-center space-y-4">
        <span
          className={cn(
            "flex h-14 w-14 items-center justify-center rounded-2xl border transition-colors",
            isDragging
              ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]"
              : "border-[var(--nav-active-border)] bg-[var(--nav-active-bg)] text-[var(--nav-active-fg)] group-hover:border-[var(--primary)]/50",
          )}
        >
          <UploadCloud className="h-7 w-7" aria-hidden="true" />
        </span>

        <div className="space-y-1.5">
          <Label
            htmlFor={inputId}
            id={headingId}
            onClick={(e) => e.stopPropagation()}
            className="block cursor-pointer text-lg font-semibold tracking-tight text-[var(--text-primary)] sm:text-xl"
          >
            {isDragging
              ? "Drop your workbook here"
              : "Upload your test-case workbook"}
          </Label>

          <p className="text-sm text-[var(--text-secondary)]">
            {hasSelectedFile
              ? "Drag and drop a replacement CSV or Excel file here, or choose another file. Selecting another file replaces the current import."
              : "Drag and drop your CSV or Excel file here, or choose a file to get started."}
          </p>
        </div>

        <div className="flex flex-col items-center justify-center gap-2.5 pt-1">
          <Button
            type="button"
            disabled={isParsing}
            onClick={(event) => {
              event.stopPropagation();
              openFilePicker();
            }}
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            {hasSelectedFile ? "Choose Another File" : "Choose File"}
          </Button>

          <Badge variant="muted" className="font-mono text-xs">
            CSV, XLSX, XLS · Up to {formatFileSize(MAX_WORKBOOK_FILE_BYTES)}
          </Badge>
        </div>

        <p
          id={hintId}
          className="inline-flex items-center justify-center gap-1.5 pt-1 text-xs text-[var(--text-muted)]"
        >
          <Shield className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            Workbook preview is parsed locally. Running the pipeline uploads the
            selected .xlsx to this application&apos;s configured backend for processing.
          </span>
        </p>
      </div>
    </div>
  );
}
