---
name: StyleSheet.create string values
description: React Native StyleSheet.create throws on plain string values as style properties
---

## Rule
Never pass plain color strings as named properties inside `StyleSheet.create`. Reference `colors.X` inline in JSX style arrays instead.

**Why:** `StyleSheet.create({ success: colors.success })` passes a string where RN expects a style object — causes `TypeError: Invalid value used as weak map key` at render time.

**How to apply:** Use inline styles like `style={{ color: colors.success }}` rather than defining a named key in StyleSheet for color-only values.
