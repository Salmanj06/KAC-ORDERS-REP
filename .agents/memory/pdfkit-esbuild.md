---
name: pdfkit esbuild externalize
description: pdfkit and fontkit cannot be bundled by esbuild due to @swc/helpers CJS dependency chain
---

## Rule
Add `"pdfkit"` and `"fontkit"` to the `external` array in `build.mjs` for any api-server that imports pdfkit.

**Why:** fontkit (a pdfkit dependency) uses `@swc/helpers/cjs/_define_property.cjs` which is already externalized (`"@swc/*"` glob). When esbuild bundles fontkit, it inlines `require('@swc/helpers/...')` but the file isn't present at runtime, causing `MODULE_NOT_FOUND`.

**How to apply:** Whenever pdfkit is added to an api-server, immediately add both `"pdfkit"` and `"fontkit"` to the `external` array in `artifacts/api-server/build.mjs`.
