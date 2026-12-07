import { chromium } from "playwright";

export interface ScannedElement {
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

export interface PageScanResult {
  url: string;
  finalUrl: string;
  origin: string;
  title: string;
  scannedAt: string;
  elementCount: number;
  elements: ScannedElement[];
}

export interface ScanPageOptions {
  allowedOrigins?: ReadonlySet<string>;
  timeoutMs?: number;
  storageState?: string;
  expandDropdowns?: boolean;
}

export function parseAllowedOrigins(raw: string | undefined): Set<string> {
  const origins = new Set<string>();
  for (const entry of (raw ?? "").split(",").map((s) => s.trim()).filter(Boolean)) {
    let parsed: URL;
    try {
      parsed = new URL(entry);
    } catch {
      throw new Error(`Invalid origin in QA_ALLOWED_ORIGINS: "${entry}".`);
    }
    if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) {
      throw new Error("QA_ALLOWED_ORIGINS must contain HTTP(S) origins without credentials.");
    }
    origins.add(parsed.origin);
  }
  return origins;
}

function validateTargetUrl(targetUrl: string, allowedOrigins: ReadonlySet<string>): URL {
  let parsed: URL;
  try {
    parsed = new URL(targetUrl.trim());
  } catch {
    throw new Error("Provide a valid absolute HTTP(S) URL to inspect.");
  }
  if (!["http:", "https:"].includes(parsed.protocol) || !parsed.hostname || parsed.username || parsed.password) {
    throw new Error("Target URL must be an HTTP(S) URL with a host and no embedded credentials.");
  }
  if (allowedOrigins.size === 0) {
    throw new Error("No approved origins configured (QA_ALLOWED_ORIGINS).");
  }
  if (!allowedOrigins.has(parsed.origin)) {
    throw new Error(`Target origin "${parsed.origin}" is not in QA_ALLOWED_ORIGINS.`);
  }
  return parsed;
}

function elementKey(el: ScannedElement): string {
  return `${el.tag}|${el.id ?? ""}|${el.name ?? ""}|${el.recommendedSelector}`;
}

export async function scanPageElements(
  targetUrl: string,
  options: ScanPageOptions = {},
): Promise<PageScanResult> {
  const allowedOrigins = options.allowedOrigins ?? parseAllowedOrigins(process.env.QA_ALLOWED_ORIGINS);
  const parsedUrl = validateTargetUrl(targetUrl, allowedOrigins);
  const timeoutMs = options.timeoutMs ?? 20000;
  const storageState = options.storageState ?? (process.env.QA_STORAGE_STATE || undefined);
  const expandDropdowns = options.expandDropdowns ?? true;

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext(storageState ? { storageState } : {});
  const page = await context.newPage();

  try {
    await page.goto(parsedUrl.toString(), { waitUntil: "domcontentloaded", timeout: timeoutMs });
    await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => undefined);

    const title = (await page.title()).trim();

    const blockedByChallenge = (await page.evaluate(ANTI_BOT_CHECK_SCRIPT)) as boolean;
    if (blockedByChallenge) {
      throw new Error(
        `Target page "${parsedUrl.origin}" returned a Cloudflare or anti-bot verification challenge ("${title || "Verification required"}") and cannot be scanned automatically. Use an allowlisted QA environment or switch to Paste / Upload HTML mode to inspect it locally.`,
      );
    }

    const elements = (await page.evaluate(BROWSER_SCAN_SCRIPT)) as ScannedElement[];
    const seenKeys = new Set(elements.map(elementKey));

    if (expandDropdowns) {
      const comboboxes = page.locator('[role="combobox"]');
      const comboCount = Math.min(await comboboxes.count(), 5);

      for (let i = 0; i < comboCount; i += 1) {
        const combo = comboboxes.nth(i);
        try {
          if (!(await combo.isVisible())) continue;

          const comboInfo = await combo.evaluate((node) => {
            const el = node as HTMLElement;
            const id = el.id?.trim() || null;
            const ariaLabelledBy = el.getAttribute("aria-labelledby")?.trim() || null;
            const ariaLabel = el.getAttribute("aria-label")?.trim() || null;
            let label: string | null = ariaLabel;
            if (!label && ariaLabelledBy) {
              const refText = ariaLabelledBy
                .split(/\s+/)
                .map((refId) => document.getElementById(refId)?.textContent?.replace(/\s+/g, " ").trim())
                .filter(Boolean)
                .join(" ");
              if (refText) label = refText;
            }
            return { id, ariaLabelledBy, ariaLabel, label };
          });

          const comboName = comboInfo.label || comboInfo.id || `Combobox ${i + 1}`;
          const matchedComboElement = elements.find(
            (el) =>
              el.role === "combobox" &&
              ((comboInfo.id && el.id === comboInfo.id) ||
                (comboInfo.ariaLabelledBy && el.ariaLabelledBy === comboInfo.ariaLabelledBy) ||
                (comboInfo.ariaLabel && el.ariaLabel === comboInfo.ariaLabel)),
          );

          await combo.click({ timeout: 3000 });
          await page.waitForTimeout(250);

          const optionLocator = page.locator('[role="option"]:visible, [role="listbox"] li:visible');
          const rawOptions = (await optionLocator.allInnerTexts())
            .map((text) => text.replace(/\s+/g, " ").trim())
            .filter(Boolean);
          const uniqueOptions = Array.from(new Set(rawOptions)).slice(0, 20);

          if (matchedComboElement && uniqueOptions.length > 0) {
            matchedComboElement.options = uniqueOptions;
          }

          const optionsToProbe = Math.min(await optionLocator.count(), 6);
          for (let optIndex = 0; optIndex < optionsToProbe; optIndex += 1) {
            try {
              if (optIndex > 0) {
                await combo.click({ timeout: 2000 });
                await page.waitForTimeout(200);
              }
              const optionNode = optionLocator.nth(optIndex);
              if (!(await optionNode.isVisible())) continue;
              const optionLabel = ((await optionNode.innerText()).replace(/\s+/g, " ").trim()) || `Option ${optIndex + 1}`;
              await optionNode.click({ timeout: 2000 });
              await page.waitForTimeout(300);

              // Ensure option selection did not navigate outside approved origins.
              const currentOrigin = new URL(page.url()).origin;
              if (!allowedOrigins.has(currentOrigin)) {
                break;
              }

              const rescan = (await page.evaluate(BROWSER_SCAN_SCRIPT)) as ScannedElement[];
              for (const candidate of rescan) {
                const key = elementKey(candidate);
                if (!seenKeys.has(key)) {
                  seenKeys.add(key);
                  elements.push({
                    ...candidate,
                    revealedBy: { combobox: comboName, option: optionLabel },
                  });
                }
              }
            } catch {
              // Ignore non-clickable or transient dropdown option failures.
            }
          }
        } catch {
          // Ignore comboboxes that cannot be expanded cleanly.
        }
      }
    }

    return {
      url: parsedUrl.toString(),
      finalUrl: page.url(),
      origin: parsedUrl.origin,
      title,
      scannedAt: new Date().toISOString(),
      elementCount: elements.length,
      elements,
    };
  } finally {
    await context.close().catch(() => undefined);
    await browser.close().catch(() => undefined);
  }
}

export const autoReadPageElements = scanPageElements;

export async function scanHtmlElements(
  html: string,
  sourceUrl?: string,
): Promise<PageScanResult> {
  if (!html.trim()) {
    throw new Error("Provide HTML markup to inspect.");
  }

  let normalizedUrl = "local://html";
  let origin = "local://html";
  if (sourceUrl?.trim()) {
    try {
      const parsed = new URL(sourceUrl.trim());
      if (["http:", "https:"].includes(parsed.protocol) && !parsed.username && !parsed.password) {
        normalizedUrl = parsed.toString();
        origin = parsed.origin;
      }
    } catch {
      // Keep local://html fallback if optional reference URL is omitted or malformed.
    }
  }

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ offline: true, javaScriptEnabled: false });
  const page = await context.newPage();

  try {
    await page.setContent(html, { waitUntil: "domcontentloaded" });
    const title = (await page.title()).trim();
    const elements = (await page.evaluate(BROWSER_SCAN_SCRIPT)) as ScannedElement[];

    return {
      url: normalizedUrl,
      finalUrl: normalizedUrl,
      origin,
      title,
      scannedAt: new Date().toISOString(),
      elementCount: elements.length,
      elements,
    };
  } finally {
    await context.close().catch(() => undefined);
    await browser.close().catch(() => undefined);
  }
}

const ANTI_BOT_CHECK_SCRIPT = `(() => {
  const title = (document.title || '').trim();
  if (/^(?:just a moment\\.{0,3}|attention required!\\s*\\|\\s*cloudflare)$/i.test(title)) {
    return true;
  }
  return Boolean(
    document.querySelector(
      '#challenge-running, #cf-challenge-running, form#challenge-form, iframe[src*="challenges.cloudflare.com"]'
    )
  );
})()`;

// Executed as a string expression so tsx/esbuild keepNames (__name) helpers are never injected into the browser context.
const BROWSER_SCAN_SCRIPT = `(() => {
  const results = [];
  const selectorQuery = [
    'input:not([type="hidden"])',
    'textarea',
    'select',
    'button',
    'a[href]',
    '[role="combobox"]',
    '[role="button"]',
    '[role="checkbox"]',
    '[role="textbox"]',
    '[role="tab"]',
    '[contenteditable="true"]',
    '[role="alert"]',
  ].join(', ');

  const isValidCssIdent = (value) => /^[A-Za-z_][A-Za-z0-9_-]*$/.test(value);
  const cleanText = (value) => {
    if (!value) return null;
    const normalized = String(value).replace(/\\s+/g, ' ').trim();
    return normalized ? normalized.slice(0, 120) : null;
  };
  const attrSelector = (attr, value) => '[' + attr + '=' + JSON.stringify(value) + ']';
  const canQuote = (value) => !/[\\r\\n]/.test(value);

  const resolveLabel = (el) => {
    if (el.id) {
      const forLabel = document.querySelector('label[for="' + CSS.escape(el.id) + '"]');
      const text = cleanText(forLabel && forLabel.textContent);
      if (text) return text;
    }
    const ariaLabelledBy = el.getAttribute('aria-labelledby');
    if (ariaLabelledBy) {
      const parts = ariaLabelledBy
        .split(/\\s+/)
        .map((refId) => {
          const refEl = document.getElementById(refId);
          return cleanText(refEl && refEl.textContent);
        })
        .filter(Boolean);
      if (parts.length > 0) return parts.join(' ');
    }
    const ariaLabel = cleanText(el.getAttribute('aria-label'));
    if (ariaLabel) return ariaLabel;

    const parentLabel = el.closest('label');
    if (parentLabel) {
      const clone = parentLabel.cloneNode(true);
      clone.querySelectorAll('input, textarea, select, button').forEach((child) => child.remove());
      const text = cleanText(clone.textContent);
      if (text) return text;
    }
    return null;
  };

  const buildFallbackCss = (
    el,
    tag,
    id,
    name,
    dataTestAttr,
    dataTest,
    ariaLabel,
    ariaLabelledBy,
    placeholder,
  ) => {
    if (id && isValidCssIdent(id)) return '#' + id;
    if (dataTestAttr && dataTest && canQuote(dataTest)) return attrSelector(dataTestAttr, dataTest);
    if (name && canQuote(name)) return tag + attrSelector('name', name);
    if (ariaLabel && canQuote(ariaLabel)) return attrSelector('aria-label', ariaLabel);
    if (ariaLabelledBy && canQuote(ariaLabelledBy)) return attrSelector('aria-labelledby', ariaLabelledBy);
    if (placeholder && canQuote(placeholder)) return tag + attrSelector('placeholder', placeholder);

    const parent = el.parentElement;
    if (parent) {
      const childIndex = Array.from(parent.children).indexOf(el);
      if (childIndex >= 0) {
        const parentId = parent.id && isValidCssIdent(parent.id) ? '#' + parent.id + ' ' : '';
        const inputType = tag === 'input' ? el.getAttribute('type') : null;
        const typePart = inputType && canQuote(inputType) ? attrSelector('type', inputType) : '';
        if (parentId || typePart) {
          return (parentId + tag + typePart + ':nth-child(' + (childIndex + 1) + ')').trim();
        }
      }
    }
    return null;
  };

  const seen = new Set();
  const nodes = document.querySelectorAll(selectorQuery);

  nodes.forEach((node) => {
    if (seen.has(node)) return;
    seen.add(node);

    const el = node;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || el.closest('[hidden]')) {
      return;
    }

    const tag = el.tagName.toLowerCase();
    const type = tag === 'input' ? (el.getAttribute('type') || 'text').toLowerCase() : null;
    const id = (el.id && el.id.trim()) || null;
    const nameAttr = el.getAttribute('name');
    const name = (nameAttr && nameAttr.trim()) || null;
    const roleAttr = el.getAttribute('role');
    const role = (roleAttr && roleAttr.trim()) || null;
    const ariaLabel = cleanText(el.getAttribute('aria-label'));
    const ariaLabelledByAttr = el.getAttribute('aria-labelledby');
    const ariaLabelledBy = (ariaLabelledByAttr && ariaLabelledByAttr.trim()) || null;
    const placeholder = cleanText(el.getAttribute('placeholder'));
    const dataTestRaw = el.getAttribute('data-test');
    const dataTestValue = (dataTestRaw && dataTestRaw.trim()) || null;
    const dataTestIdRaw = el.getAttribute('data-testid');
    const dataTestIdValue = (dataTestIdRaw && dataTestIdRaw.trim()) || null;
    const dataTestAttr = dataTestValue ? 'data-test' : dataTestIdValue ? 'data-testid' : null;
    const dataTest = dataTestValue || dataTestIdValue;
    const isContentEditable = el.getAttribute('contenteditable') === 'true';

    const rawText =
      tag === 'input' && (type === 'submit' || type === 'button' || type === 'reset')
        ? cleanText(el.value)
        : tag === 'select'
          ? null
          : cleanText(el.innerText || el.textContent);

    const explicitLabel = resolveLabel(el);
    const label =
      explicitLabel ||
      (tag === 'button' ||
      tag === 'a' ||
      role === 'button' ||
      role === 'tab' ||
      (tag === 'input' && (type === 'submit' || type === 'button'))
        ? rawText
        : null);

    const fallbackCss = buildFallbackCss(
      el,
      tag,
      id,
      name,
      dataTestAttr,
      dataTest,
      ariaLabel,
      ariaLabelledBy,
      placeholder,
    );

    let recommendedSelector = '';
    let registryActionTemplate = '';

    if (
      (tag === 'button' || role === 'button' || (tag === 'input' && (type === 'submit' || type === 'button'))) &&
      label &&
      canQuote(label)
    ) {
      recommendedSelector = 'button ' + JSON.stringify(label);
      registryActionTemplate = 'Click button ' + JSON.stringify(label);
    } else if (tag === 'a' && label && canQuote(label)) {
      recommendedSelector = 'link ' + JSON.stringify(label);
      registryActionTemplate = 'Click link ' + JSON.stringify(label);
    } else if (role === 'tab' && label && canQuote(label)) {
      recommendedSelector = 'tab ' + JSON.stringify(label);
      registryActionTemplate = 'Click tab ' + JSON.stringify(label);
    } else if (type === 'checkbox' || role === 'checkbox') {
      recommendedSelector = fallbackCss || 'input[type="checkbox"]';
      registryActionTemplate = 'Check ' + recommendedSelector;
    } else if (type === 'radio') {
      recommendedSelector = fallbackCss || 'input[type="radio"]';
      registryActionTemplate = 'Check ' + recommendedSelector;
    } else if (tag === 'select') {
      recommendedSelector = fallbackCss || (name ? '//select[@name=' + JSON.stringify(name) + ']' : 'select');
      registryActionTemplate = 'Select the option with value <option_value> in ' + recommendedSelector;
    } else if (role === 'combobox') {
      recommendedSelector =
        fallbackCss ||
        (ariaLabelledBy
          ? '//*[@aria-labelledby=' + JSON.stringify(ariaLabelledBy) + ']'
          : ariaLabel
            ? '//*[@aria-label=' + JSON.stringify(ariaLabel) + ']'
            : '[role="combobox"]');
      registryActionTemplate = 'Click ' + recommendedSelector;
    } else if (isContentEditable || role === 'textbox') {
      recommendedSelector =
        fallbackCss ||
        (ariaLabel
          ? '//*[@aria-label=' + JSON.stringify(ariaLabel) + ']'
          : ariaLabelledBy
            ? '//*[@aria-labelledby=' + JSON.stringify(ariaLabelledBy) + ']'
            : '[contenteditable="true"]');
      registryActionTemplate = 'Fill ' + recommendedSelector + ' with "<value>"';
    } else if (role === 'alert') {
      recommendedSelector = fallbackCss || '[role="alert"]';
      registryActionTemplate = recommendedSelector + ' is visible';
    } else if ((tag === 'input' || tag === 'textarea') && explicitLabel && canQuote(explicitLabel)) {
      recommendedSelector = JSON.stringify(explicitLabel) + ' field';
      registryActionTemplate = 'Enter "<value>" into ' + JSON.stringify(explicitLabel) + ' field';
    } else if (tag === 'input' || tag === 'textarea') {
      if (fallbackCss) {
        recommendedSelector = fallbackCss;
        registryActionTemplate = 'Fill ' + recommendedSelector + ' with "<value>"';
      }
    } else if (fallbackCss) {
      recommendedSelector = fallbackCss;
      registryActionTemplate = 'Click ' + recommendedSelector;
    }

    if (recommendedSelector) {
      results.push({
        tag,
        type,
        id,
        name,
        role,
        label,
        placeholder,
        text: rawText,
        ariaLabel,
        ariaLabelledBy,
        dataTest,
        recommendedSelector,
        registryActionTemplate,
      });
    }
  });

  return results;
})()`;
