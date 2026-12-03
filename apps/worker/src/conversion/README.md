# Data Conversion — final Section 3 contract (v4)

Replace this complete folder at `apps/worker/src/conversion/`.

From the repository root, run the conversion workspace command:

```powershell
npm run conversion --workspace=@playwright-automation/worker -- ".\artifacts\pipeline\Megaworld Cognigy UAT.pipeline.json" --limit=1
```

Remove `--limit=1` to process all eligible cases. The command retains the existing three output filenames. `.playwright-instructions.json` uses contract `qa-playwright-execution-v4` and contains READY cases only. The complete schema and adapter requirements are documented in `SECTION-3-EXECUTION-CONTRACT.md`.


Run the conversion regression suite from the worker directory:

```powershell
npx tsx --test src/conversion/tests/conversion.regression.test.ts
```

Conversion statuses distinguish source/test-plan problems from operational failures:
`INVALID` means malformed AI planner output; `CONVERSION_ERROR` means the AI service,
configuration, infrastructure, or conversion assembly prevented the case from being
converted. Neither status is executable. The Playwright instruction file still contains
READY cases only.
