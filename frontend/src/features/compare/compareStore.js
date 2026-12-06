import { useSyncExternalStore } from "react";

// Up to three repositories, kept in this browser. Works for guests too.
const KEY = "repofinder.compare";
export const MAX_COMPARE = 3;
const listeners = new Set();

function read() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((s) => typeof s === "string").slice(0, MAX_COMPARE) : [];
  } catch {
    return [];
  }
}
let snapshot = read();

function write(next) {
  snapshot = next;
  localStorage.setItem(KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
}

export function toggleCompare(fullName) {
  if (snapshot.includes(fullName)) {
    write(snapshot.filter((n) => n !== fullName));
    return "removed";
  }
  if (snapshot.length >= MAX_COMPARE) return "full";
  write([...snapshot, fullName]);
  return "added";
}
export const clearCompare = () => write([]);
export const setCompare = (names) => write(names.slice(0, MAX_COMPARE));

export function useCompareList() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => snapshot
  );
}
