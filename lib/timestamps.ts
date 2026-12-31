
export interface ExtractedTimestamp {
  raw: string;
  label: string;
  index: number;
}

export function formatTimeOnly(iso: string | number | Date): string {
  const date = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function formatShortDate(iso: string | number | Date): string {
  const date = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-GB", {
    month: "short",
    day: "numeric",
  });
}

export function formatDateTime(iso: string | number | Date): string {
  const date = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  const sameYear = date.getFullYear() === now.getFullYear();
  const datePart = date.toLocaleDateString("en-GB", {
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
  });
  const timePart = formatTimeOnly(date);
  return `${datePart} · ${timePart}`;
}

export function formatRelativeTime(
  iso: string | number | Date,
  now: Date = new Date(),
): string {
  const date = iso instanceof Date ? iso : new Date(iso);
  const ms = date.getTime();
  if (Number.isNaN(ms)) return "";

  const diffSec = Math.round((now.getTime() - ms) / 1000);
  if (diffSec < 0) {
    return formatDateTime(date);
  }
  if (diffSec < 45) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return `Yesterday · ${formatTimeOnly(date)}`;
  if (diffDay < 7) return `${diffDay}d ago`;
  return formatShortDate(date);
}

export function extractTimestampsFromText(text: string): ExtractedTimestamp[] {
  const found: ExtractedTimestamp[] = [];
  const patterns: RegExp[] = [
    /\[\d{1,2}\/\d{1,2}\/\d{2,4},\s*\d{1,2}:\d{2}(?::\d{2})?(?:\s*[APap][Mm])?\]/g,
    /(?:^|\n)(\d{1,2}\/\d{1,2}\/\d{2,4},\s*\d{1,2}:\d{2}(?:\s*[APap][Mm])?)\s*-\s*/g,
    /\b\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2})?\b/g,
    /^Date:\s*(.+)$/gim,
  ];

  for (const re of patterns) {
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const raw = (m[1] ?? m[0]).trim();
      if (!raw) continue;
      found.push({
        raw,
        label: raw.replace(/^\[|\]$/g, ""),
        index: m.index,
      });
    }
  }

  return found.sort((a, b) => a.index - b.index);
}
