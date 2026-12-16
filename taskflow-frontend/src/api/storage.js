// Safe wrapper around localStorage: falls back to memory when storage is blocked.
const memory = {};

export function readJSON(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return key in memory ? memory[key] : fallback;
  }
}

export function writeJSON(key, value) {
  memory[key] = value;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable: memory copy is used */
  }
}

export function remove(key) {
  delete memory[key];
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}
