export type StorageArea = "local" | "session";

// Looked up on every call: touching window.localStorage itself throws when site data is blocked.
const area = (which: StorageArea): Storage => (which === "local" ? localStorage : sessionStorage);

export const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

/** Like isObject, but arrays don't count. */
export const isRecord = (v: unknown): v is Record<string, unknown> => isObject(v) && !Array.isArray(v);

/** Never throws. Null when the key is missing or storage is unavailable. */
export function readRaw(which: StorageArea, key: string): string | null {
  try {
    return area(which).getItem(key);
  } catch {
    return null;
  }
}

/** Best effort. Never throws. False when the value was not saved. */
export function writeRaw(which: StorageArea, key: string, value: string): boolean {
  try {
    area(which).setItem(key, value);
    return true;
  } catch {
    // private mode, blocked site data or a full quota: the value just won't persist
    return false;
  }
}

/** Never throws: a missing value, bad JSON and invalid shapes all give `fallback`. */
export function parseStored<T>(raw: string | null, fallback: T, isValid?: (v: unknown) => v is T): T {
  if (raw === null) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isValid && !isValid(parsed) ? fallback : (parsed as T);
  } catch {
    return fallback;
  }
}

/** Never throws: blocked storage, missing keys, bad JSON and invalid shapes all give `fallback`. */
export function readStored<T>(
  which: StorageArea,
  key: string,
  fallback: T,
  isValid?: (v: unknown) => v is T,
): T {
  return parseStored(readRaw(which, key), fallback, isValid);
}

/** Best effort. Never throws. False when the value was not saved. */
export function writeStored(which: StorageArea, key: string, value: unknown): boolean {
  return writeRaw(which, key, JSON.stringify(value));
}

export function removeStored(which: StorageArea, key: string): void {
  try {
    area(which).removeItem(key);
  } catch {
    // same as writeStored: nothing to clean up if storage is unavailable
  }
}
