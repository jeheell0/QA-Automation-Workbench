"use client";

import * as React from "react";
import {
  AlertCircle,
  Check,
  Code2,
  Copy,
  FileUp,
  Globe,
  LoaderCircle,
  SearchCode,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface ScannedElement {
  tag: string;
  type: string | null;
  id: string | null;
  name: string | null;
  role: string | null;
  label: string | null;
  placeholder: string | null;
  text: string | null;
  ariaLabel: string | null;
  ariaLabelledBy: string | null;
  dataTest: string | null;
  recommendedSelector: string;
  registryActionTemplate: string;
  options?: string[];
  revealedBy?: {
    combobox: string;
    option: string;
  };
}

interface PageScanResult {
  url: string;
  finalUrl: string;
  origin: string;
  title: string;
  scannedAt: string;
  elementCount: number;
  elements: ScannedElement[];
}

type InspectMode = "url" | "html";

export interface UrlInspectorHandle {
  scanUrl: (targetUrl: string, originsOverride?: string) => void;
}

export interface UrlInspectorPlaceholderProps {
  allowedOrigins?: string;
  onAllowedOriginsChange?: (value: string) => void;
  detectedUrls?: string[];
}

function parseValidHttpUrl(raw: string): URL | null {
  try {
    const parsed = new URL(raw.trim());
    if (
      ["http:", "https:"].includes(parsed.protocol) &&
      parsed.hostname &&
      !parsed.username &&
      !parsed.password
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function mergeOriginList(existing: string, originToAdd: string): string {
  const origins = new Set<string>();
  for (const entry of existing.split(",").map((s) => s.trim()).filter(Boolean)) {
    const parsed = parseValidHttpUrl(entry);
    origins.add(parsed ? parsed.origin : entry);
  }
  origins.add(originToAdd);
  return Array.from(origins).join(", ");
}

export const UrlInspectorPlaceholder = React.forwardRef<
  UrlInspectorHandle,
  UrlInspectorPlaceholderProps
>(function UrlInspectorPlaceholder(
  {
    allowedOrigins: controlledAllowedOrigins,
    onAllowedOriginsChange,
    detectedUrls = [],
  },
  ref,
) {
  const [mode, setMode] = React.useState<InspectMode>("url");
  const [url, setUrl] = React.useState("");
  const [localAllowedOrigins, setLocalAllowedOrigins] = React.useState("");
  const [allowTargetOrigin, setAllowTargetOrigin] = React.useState(true);
  const [expandDropdowns, setExpandDropdowns] = React.useState(true);
  const [htmlInput, setHtmlInput] = React.useState("");
  const [htmlFileName, setHtmlFileName] = React.useState<string | null>(null);
  const [sourceUrl, setSourceUrl] = React.useState("");
  const [isScanning, setIsScanning] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<PageScanResult | null>(null);
  const [copied, setCopied] = React.useState(false);

  const abortControllerRef = React.useRef<AbortController | null>(null);

  const allowedOrigins = controlledAllowedOrigins ?? localAllowedOrigins;
  const setAllowedOrigins = onAllowedOriginsChange ?? setLocalAllowedOrigins;

  const formattedJson = React.useMemo(
    () => (result ? JSON.stringify(result, null, 2) : ""),
    [result],
  );

  const executeScan = React.useCallback(
    async (payloadBody: Record<string, unknown>) => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setIsScanning(true);
      setError(null);
      setCopied(false);

      try {
        const response = await fetch("/api/inspect-url", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payloadBody),
          signal: controller.signal,
        });

        const payload = (await response.json()) as PageScanResult | { error?: string };
        if (!response.ok) {
          const message =
            "error" in payload && typeof payload.error === "string"
              ? payload.error
              : `Inspection failed (HTTP ${response.status}).`;
          throw new Error(message);
        }

        setResult(payload as PageScanResult);
      } catch (scanError) {
        if (scanError instanceof DOMException && scanError.name === "AbortError") {
          return;
        }
        setResult(null);
        setError(
          scanError instanceof Error
            ? scanError.message
            : "Unable to scan page elements.",
        );
      } finally {
        if (abortControllerRef.current === controller) {
          setIsScanning(false);
        }
      }
    },
    [],
  );

  React.useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  React.useImperativeHandle(
    ref,
    () => ({
      scanUrl: (targetUrl: string, originsOverride?: string) => {
        const trimmed = targetUrl.trim();
        if (!trimmed) return;
        const parsed = parseValidHttpUrl(trimmed);
        const baseOrigins = originsOverride ?? allowedOrigins;
        const originsForScan = parsed
          ? mergeOriginList(baseOrigins, parsed.origin)
          : baseOrigins;

        setMode("url");
        setUrl(trimmed);
        void executeScan({
          mode: "url",
          url: trimmed,
          allowedOrigins: originsForScan.trim() || undefined,
          allowTargetOrigin: true,
          expandDropdowns,
        });
      },
    }),
    [allowedOrigins, expandDropdowns, executeScan],
  );

  const handleUrlPaste = React.useCallback(
    (event: React.ClipboardEvent<HTMLInputElement>) => {
      const pastedText = event.clipboardData.getData("text").trim();
      const parsed = parseValidHttpUrl(pastedText);
      if (!parsed) return;

      const updatedOrigins = mergeOriginList(allowedOrigins, parsed.origin);
      setAllowedOrigins(updatedOrigins);
      setUrl(pastedText);
      event.preventDefault();

      void executeScan({
        mode: "url",
        url: pastedText,
        allowedOrigins: updatedOrigins,
        allowTargetOrigin: true,
        expandDropdowns,
      });
    },
    [allowedOrigins, setAllowedOrigins, expandDropdowns, executeScan],
  );

  const handleSelectDetectedUrl = React.useCallback(
    (target: string) => {
      const parsed = parseValidHttpUrl(target);
      const updatedOrigins = parsed
        ? mergeOriginList(allowedOrigins, parsed.origin)
        : allowedOrigins;
      if (parsed) {
        setAllowedOrigins(updatedOrigins);
      }
      setMode("url");
      setUrl(target);

      void executeScan({
        mode: "url",
        url: target,
        allowedOrigins: updatedOrigins.trim() || undefined,
        allowTargetOrigin: true,
        expandDropdowns,
      });
    },
    [allowedOrigins, setAllowedOrigins, expandDropdowns, executeScan],
  );

  const handleHtmlFileChange = React.useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        setHtmlInput(text);
        setHtmlFileName(file.name);
        setError(null);
      } catch {
        setError("Could not read the selected HTML file.");
      }
    },
    [],
  );

  const handleScan = React.useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (mode === "url") {
        const trimmed = url.trim();
        if (!trimmed) {
          setError("Enter a URL to inspect.");
          return;
        }
        const parsed = parseValidHttpUrl(trimmed);
        let effectiveOrigins = allowedOrigins;
        if (parsed && allowTargetOrigin && !allowedOrigins.trim()) {
          effectiveOrigins = parsed.origin;
          setAllowedOrigins(parsed.origin);
        }
        await executeScan({
          mode: "url",
          url: trimmed,
          allowedOrigins: effectiveOrigins.trim() || undefined,
          allowTargetOrigin,
          expandDropdowns,
        });
        return;
      }

      if (!htmlInput.trim()) {
        setError("Paste page HTML or upload a saved .html file to inspect.");
        return;
      }
      await executeScan({
        mode: "html",
        html: htmlInput,
        sourceUrl: sourceUrl.trim() || undefined,
      });
    },
    [
      mode,
      url,
      allowedOrigins,
      allowTargetOrigin,
      expandDropdowns,
      htmlInput,
      sourceUrl,
      setAllowedOrigins,
      executeScan,
    ],
  );

  const handleCopyJson = React.useCallback(async () => {
    if (!formattedJson) return;
    try {
      await navigator.clipboard.writeText(formattedJson);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy JSON to clipboard.");
    }
  }, [formattedJson]);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2">
              {mode === "url" ? (
                <Globe className="h-5 w-5 text-[var(--gold-primary)]" aria-hidden="true" />
              ) : (
                <Code2 className="h-5 w-5 text-[var(--gold-primary)]" aria-hidden="true" />
              )}
              URL Element Inspector &amp; Allowed Origins
            </CardTitle>
            <Badge variant="gold">Temporary UI Placeholder</Badge>
          </div>
          <CardDescription>
            Automatically extracts allowed origins and scans page elements when you upload an
            .xlsx workbook or paste a URL—including conditional fields inside combobox dropdowns.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="allowed-origins-input">
              QA Allowed Origins (auto-populated from workbook/URL, editable in real time)
            </Label>
            <Input
              id="allowed-origins-input"
              type="text"
              placeholder="https://www.saucedemo.com, https://the-internet.herokuapp.com"
              value={allowedOrigins}
              onChange={(event) => setAllowedOrigins(event.target.value)}
              disabled={isScanning}
            />
            <p className="text-xs text-[var(--text-muted)]">
              Applied dynamically in real time to both <strong>Workbook Automation</strong> runs and{" "}
              <strong>URL Scans</strong> on this page (full URLs are normalized to origins
              automatically). Leave blank to auto-extract from the workbook or use{" "}
              <code>apps/worker/.env</code>.
            </p>
          </div>

          {detectedUrls.length > 0 ? (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[var(--text-secondary)]">
                URLs detected in uploaded workbook (click to inspect):
              </p>
              <div className="flex flex-wrap gap-2">
                {detectedUrls.map((detectedUrl) => (
                  <Button
                    key={detectedUrl}
                    type="button"
                    size="sm"
                    variant={url === detectedUrl ? "default" : "outline"}
                    onClick={() => handleSelectDetectedUrl(detectedUrl)}
                    disabled={isScanning}
                    className="h-auto max-w-full truncate py-1 text-xs"
                  >
                    {detectedUrl}
                  </Button>
                ))}
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap gap-2 pt-1">
            <Button
              type="button"
              variant={mode === "url" ? "default" : "outline"}
              size="sm"
              onClick={() => {
                setMode("url");
                setError(null);
              }}
              disabled={isScanning}
            >
              <Globe className="h-4 w-4" aria-hidden="true" />
              Scan URL
            </Button>
            <Button
              type="button"
              variant={mode === "html" ? "default" : "outline"}
              size="sm"
              onClick={() => {
                setMode("html");
                setError(null);
              }}
              disabled={isScanning}
            >
              <Code2 className="h-4 w-4" aria-hidden="true" />
              Paste / Upload HTML
            </Button>
          </div>

          <form onSubmit={handleScan} className="space-y-4">
            {mode === "url" ? (
              <>
                <div className="space-y-2">
                  <Label htmlFor="inspect-url-input">
                    Target URL (pasting a valid URL triggers auto-scan)
                  </Label>
                  <Input
                    id="inspect-url-input"
                    type="url"
                    placeholder="https://www.saucedemo.com/"
                    value={url}
                    onChange={(event) => setUrl(event.target.value)}
                    onPaste={handleUrlPaste}
                    disabled={isScanning}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <label className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded border-[var(--border-subtle)]"
                      checked={expandDropdowns}
                      onChange={(event) => setExpandDropdowns(event.target.checked)}
                      disabled={isScanning}
                    />
                    <span>
                      Auto-expand conditional dropdowns (<code>[role=&quot;combobox&quot;]</code>)
                      to discover hidden fields &amp; options
                    </span>
                  </label>

                  <label className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded border-[var(--border-subtle)]"
                      checked={allowTargetOrigin}
                      onChange={(event) => setAllowTargetOrigin(event.target.checked)}
                      disabled={isScanning || Boolean(allowedOrigins.trim())}
                    />
                    <span>Automatically allow this target URL&apos;s origin for this scan</span>
                  </label>
                </div>
              </>
            ) : (
              <>
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)]/60 p-3 text-xs text-[var(--text-secondary)]">
                  For client-rendered or Cloudflare-protected pages open in Chrome: open DevTools
                  Elements -&gt; right-click <code>&lt;html&gt;</code> -&gt; Copy -&gt;{" "}
                  <strong>Copy outerHTML</strong> (or run{" "}
                  <code className="rounded bg-[var(--surface-elevated)] px-1.5 py-0.5 font-mono text-[var(--text-primary)]">
                    copy(document.documentElement.outerHTML)
                  </code>{" "}
                  in Console), then paste below.
                </div>

                <div className="space-y-2">
                  <Label htmlFor="inspect-html-file">Upload saved .html file (optional)</Label>
                  <div className="flex flex-wrap items-center gap-3">
                    <label
                      htmlFor="inspect-html-file"
                      className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-secondary)]"
                    >
                      <FileUp className="h-4 w-4" aria-hidden="true" />
                      Choose HTML File
                    </label>
                    <input
                      id="inspect-html-file"
                      type="file"
                      accept=".html,.htm,text/html"
                      className="sr-only"
                      onChange={handleHtmlFileChange}
                      disabled={isScanning}
                    />
                    {htmlFileName ? (
                      <span className="text-xs text-[var(--text-secondary)]">
                        Loaded: <strong>{htmlFileName}</strong>
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="inspect-source-url">Reference URL (optional)</Label>
                  <Input
                    id="inspect-source-url"
                    type="url"
                    placeholder="https://harayabank.zendesk.com/hc/en-us/requests/new?ticket_form_id=18626008184847"
                    value={sourceUrl}
                    onChange={(event) => setSourceUrl(event.target.value)}
                    disabled={isScanning}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="inspect-html-textarea">Page HTML</Label>
                  <textarea
                    id="inspect-html-textarea"
                    rows={8}
                    placeholder="Paste rendered HTML here..."
                    value={htmlInput}
                    onChange={(event) => {
                      setHtmlInput(event.target.value);
                      if (htmlFileName) setHtmlFileName(null);
                    }}
                    disabled={isScanning}
                    required
                    className="flex w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 py-2 font-mono text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus-visible:border-[var(--ring)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]/35 disabled:cursor-not-allowed disabled:opacity-50"
                  />
                </div>
              </>
            )}

            <div className="flex items-center gap-3">
              <Button type="submit" disabled={isScanning}>
                {isScanning ? (
                  <>
                    <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Scanning...
                  </>
                ) : (
                  <>
                    <SearchCode className="h-4 w-4" aria-hidden="true" />
                    {mode === "html" ? "Scan HTML Elements" : "Scan Elements"}
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {error ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>Scan failed</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Scanned Elements JSON</CardTitle>
              <CardDescription>
                {result
                  ? `${result.title || result.finalUrl} — ${result.elementCount} element(s) detected`
                  : "Temporary JSON output placeholder. Upload an .xlsx workbook or paste a URL to auto-populate elements."}
              </CardDescription>
            </div>
            {result ? (
              <div className="flex items-center gap-2">
                <Badge variant="emerald">{result.elementCount} elements</Badge>
                <Button type="button" variant="outline" size="sm" onClick={handleCopyJson}>
                  {copied ? (
                    <>
                      <Check className="h-4 w-4" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      Copy JSON
                    </>
                  )}
                </Button>
              </div>
            ) : null}
          </div>
        </CardHeader>
        <CardContent>
          {result ? (
            <pre className="max-h-[600px] overflow-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-4 font-mono text-xs leading-relaxed text-[var(--text-primary)]">
              {formattedJson}
            </pre>
          ) : (
            <div className="rounded-lg border border-dashed border-[var(--border-subtle)] bg-[var(--surface-secondary)]/50 p-8 text-center text-sm text-[var(--text-muted)]">
              No scan results yet. Upload an .xlsx workbook with URLs or paste a URL above to
              automatically inspect its interactive elements as JSON.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
});
