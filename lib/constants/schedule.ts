export const APP_TIMEZONE = "Asia/Jakarta";
export const WIB_OFFSET = "+07:00";

export const OPERATING_START_HOUR = 8;
export const OPERATING_END_HOUR = 18;
export const OPERATING_TOTAL_MINUTES = (OPERATING_END_HOUR - OPERATING_START_HOUR) * 60; // 600
export const SLOT_INTERVAL_MINUTES = 30;
export const TOTAL_DAILY_SLOTS = OPERATING_TOTAL_MINUTES / SLOT_INTERVAL_MINUTES; // 20
export const MIN_BOOKING_MINUTES = 30;
export const MAX_BOOKING_MINUTES = 240; // 4 hours

/** Generate 30-minute time options from 08:00 to 18:00 */
export function getTimeOptions(includeEnd = true): string[] {
  const options: string[] = [];
  const lastSlot = includeEnd ? TOTAL_DAILY_SLOTS : TOTAL_DAILY_SLOTS - 1;
  for (let i = 0; i <= lastSlot; i++) {
    const totalMinutes = OPERATING_START_HOUR * 60 + i * SLOT_INTERVAL_MINUTES;
    const hh = String(Math.floor(totalMinutes / 60)).padStart(2, "0");
    const mm = String(totalMinutes % 60).padStart(2, "0");
    options.push(`${hh}:${mm}`);
  }
  return options;
}

export function getHourlyLabels(): string[] {
  const labels: string[] = [];
  for (let h = OPERATING_START_HOUR; h <= OPERATING_END_HOUR; h++) {
    labels.push(`${String(h).padStart(2, "0")}:00`);
  }
  return labels;
}

/** Return current local YYYY-MM-DD in Asia/Jakarta */
export function getTodayWibDate(): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(new Date());
}

/** Add days to a YYYY-MM-DD date string safely */
export function shiftDateString(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

/** Build an ISO 8601 timestamp with +07:00 offset from YYYY-MM-DD and HH:mm */
export function buildWibTimestamp(dateStr: string, timeStr: string): string {
  return `${dateStr}T${timeStr}:00${WIB_OFFSET}`;
}

/** Extract HH:mm in Asia/Jakarta from an ISO timestamp */
export function formatWibTime(isoString: string): string {
  const date = new Date(isoString);
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: APP_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

/** Extract YYYY-MM-DD in Asia/Jakarta from an ISO timestamp */
export function formatWibDate(isoString: string): string {
  const date = new Date(isoString);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** Human-readable date label in Asia/Jakarta */
export function formatWibDateDisplay(dateStr: string): string {
  const dt = new Date(`${dateStr}T12:00:00${WIB_OFFSET}`);
  return new Intl.DateTimeFormat("en-US", {
    timeZone: APP_TIMEZONE,
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(dt);
}

/** Minutes since 08:00 WIB for an ISO timestamp */
export function getMinutesSinceOpening(isoString: string): number {
  const hhmm = formatWibTime(isoString);
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m - OPERATING_START_HOUR * 60;
}

/** Minutes since 08:00 WIB for an HH:mm string */
export function timeStringToMinutesSinceOpening(timeStr: string): number {
  const [h, m] = timeStr.split(":").map(Number);
  return h * 60 + m - OPERATING_START_HOUR * 60;
}

/** Calculate CSS left% and width% on the 08:00-18:00 timeline (PRD Section 21.2) */
export function calculateTimelinePosition(
  startIso: string,
  endIso: string
): { leftPercent: number; widthPercent: number } {
  const startMin = Math.max(0, getMinutesSinceOpening(startIso));
  const endMin = Math.min(OPERATING_TOTAL_MINUTES, getMinutesSinceOpening(endIso));
  const durationMin = Math.max(0, endMin - startMin);
  return {
    leftPercent: (startMin / OPERATING_TOTAL_MINUTES) * 100,
    widthPercent: (durationMin / OPERATING_TOTAL_MINUTES) * 100,
  };
}

/** Clamp a clicked slot start time + 60 min default duration inside 08:00-18:00 */
export function clampDefaultSelection(slotIndex: number): {
  startTime: string;
  endTime: string;
} {
  const clampedStart = Math.max(0, Math.min(TOTAL_DAILY_SLOTS - 1, slotIndex));
  const startMin = OPERATING_START_HOUR * 60 + clampedStart * SLOT_INTERVAL_MINUTES;
  const endMin = Math.min(OPERATING_END_HOUR * 60, startMin + 60);
  const fmt = (mins: number) =>
    `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
  return {
    startTime: fmt(startMin),
    endTime: fmt(endMin),
  };
}

/** Check if two half-open intervals [s1, e1) and [s2, e2) overlap */
export function intervalsOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  const a1 = new Date(startA).getTime();
  const a2 = new Date(endA).getTime();
  const b1 = new Date(startB).getTime();
  const b2 = new Date(endB).getTime();
  return a1 < b2 && a2 > b1;
}
