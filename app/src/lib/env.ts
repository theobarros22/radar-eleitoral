export function cleanEnvValue(value: string | undefined, fallback = "") {
  return String(value ?? fallback).replace(/^\uFEFF/, "").trim();
}
