export const GIB = 1024 ** 3;

export function formatTimestamp(value: string | null | undefined): string {
  if (!value) return "NEVER";
  const timestamp = new Date(value);
  return Number.isNaN(timestamp.getTime()) ? "—" : timestamp.toLocaleString();
}

export function formatIstTimestamp(value: string): string {
  const timestamp = new Date(value);
  if (Number.isNaN(timestamp.getTime())) return "—";
  return `${new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "medium",
    timeZone: "Asia/Kolkata",
  }).format(timestamp)} IST`;
}

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes == null || !Number.isFinite(bytes)) return "—";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KiB", "MiB", "GiB", "TiB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(value >= 10 ? 1 : 2)} ${units[unit]}`;
}

export function formatRate(bytesPerSecond: number | null | undefined): string {
  return bytesPerSecond == null ? "—" : `${formatBytes(bytesPerSecond)}/s`;
}

export function formatBitRate(bytesPerSecond: number): string {
  const bitsPerSecond = bytesPerSecond * 8;
  if (bitsPerSecond >= 1_000_000) {
    return `${(bitsPerSecond / 1_000_000).toFixed(2)} Mbit/s`;
  }
  if (bitsPerSecond >= 1_000) {
    return `${(bitsPerSecond / 1_000).toFixed(2)} kbit/s`;
  }
  return `${Math.round(bitsPerSecond)} bit/s`;
}

export function handshakeActivity(timestamp: number | null): {
  label: string;
  recent: boolean;
} {
  if (timestamp === null) return { label: "NO HANDSHAKE", recent: false };
  const ageSeconds = Math.floor(Date.now() / 1000 - timestamp);
  if (ageSeconds < 0) return { label: "CLOCK SKEW", recent: false };
  return ageSeconds <= 180
    ? { label: "RECENT HANDSHAKE", recent: true }
    : { label: "STALE HANDSHAKE", recent: false };
}

export function formatAge(timestamp: number | null): string {
  if (!timestamp) return "NEVER";
  const seconds = Math.max(0, Math.floor(Date.now() / 1000 - timestamp));
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

export function bytesFromGiB(value: string): number | null {
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0
    ? Math.round(parsed * GIB)
    : null;
}

export function formatQuota(value: number | null): string {
  if (value === null) return "NO CAP";
  return `${(value / GIB).toFixed(value % GIB === 0 ? 0 : 1)} GiB`;
}

export function quotaInput(value: number | null): string {
  return value === null ? "" : (value / GIB).toString();
}
