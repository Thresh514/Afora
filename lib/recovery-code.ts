export const RECOVERY_PROVIDER = "recovery";

export function normalizeRecoveryCode(value: string) {
  return value.trim().replace(/[\s-]/g, "").toUpperCase();
}

export function recoveryCodeScheme(code: string) {
  if (/^[0-9A-F]{32}$/.test(code)) return "sha256";
  if (/^[0-9A-F]{10}$/.test(code)) return "legacy_sha256";
  return null;
}
