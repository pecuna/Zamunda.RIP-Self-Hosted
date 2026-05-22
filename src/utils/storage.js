// Thin wrapper around localStorage with namespacing + JSON-safe values.
// All renderer-side preferences (theme, sync interval, etc.) go through this.

const PREFIX = "zamundarip_";

export const storage = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      if (raw === null || raw === undefined) return fallback;
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  },

  set(key, value) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch {
      // localStorage quota / private-mode fail → silently ignore
    }
  },

  remove(key) {
    try {
      localStorage.removeItem(PREFIX + key);
    } catch {}
  },
};
