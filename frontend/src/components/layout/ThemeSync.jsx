import { useEffect } from "react";
import { useMe } from "../../features/dashboard/useMe";
import { applyStoredTheme, hasStoredTheme, setTheme } from "../../lib/theme";

/**
 * Keeps the page in the chosen theme. This browser's choice wins; a signed-in
 * user's saved setting is adopted only when this browser has no choice yet.
 */
export default function ThemeSync() {
  const saved = useMe().data?.settings?.theme;
  useEffect(() => {
    applyStoredTheme();
  }, []);
  useEffect(() => {
    if (saved && !hasStoredTheme()) setTheme(saved);
  }, [saved]);
  return null;
}
