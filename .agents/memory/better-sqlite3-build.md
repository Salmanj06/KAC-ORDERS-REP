---
name: better-sqlite3 build approval
description: better-sqlite3 requires native compilation; pnpm blocks it by default
---

## Rule
Add `better-sqlite3` to the `onlyBuiltDependencies` list in `pnpm-workspace.yaml` before or immediately after installing it.

**Why:** pnpm 10 requires explicit approval for packages that run build scripts (native addons). Without it, better-sqlite3 installs without compiling its native `.node` file and fails at runtime.

**How to apply:** Add to the `onlyBuiltDependencies` array in `pnpm-workspace.yaml`, then run `pnpm install` to trigger the build script.
