---
name: expo-router auth routing
description: Correct pattern for auth-gated navigation in expo-router apps
---

## Rule
Use `useSegments` + `useRouter` inside a `useEffect` to redirect unauthenticated users, rather than conditionally returning different `<Stack>` trees.

**Why:** Returning a different `<Stack>` on `!token` doesn't force a navigation — expo-router still renders the current route. The `useSegments`+`useRouter` approach actually navigates to `/login` or `/(tabs)`.

**How to apply:**
```tsx
function AuthGuard({ children }) {
  const { token, isLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;
    const inAuthGroup = segments[0] === "(tabs)";
    if (!token && inAuthGroup) router.replace("/login");
    else if (token && segments[0] === "login") router.replace("/(tabs)");
  }, [token, isLoading, segments]);
  ...
}
```
Wrap the root Stack with this guard component.
