/** Quarter-hour minute values used across date/time pickers. */
export const QUARTER_MINUTES = [0, 15, 30, 45] as const;

export type TimeSlotOption = { value: string; label: string };

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function slotLabel(hour24: number, minute: number): string {
  const period = hour24 < 12 ? "AM" : "PM";
  const hour12 = hour24 === 0 ? 12 : hour24 > 12 ? hour24 - 12 : hour24;
  return `${hour12}:${pad2(minute)} ${period}`;
}

/** Every 15 minutes — value is always `HH:mm` (24h) for existing wizard fields. */
export function buildQuarterHourTimeOptions(): TimeSlotOption[] {
  const out: TimeSlotOption[] = [];
  for (let h = 0; h < 24; h++) {
    for (const m of QUARTER_MINUTES) {
      out.push({ value: `${pad2(h)}:${pad2(m)}`, label: slotLabel(h, m) });
    }
  }
  return out;
}

/** Snap legacy/free-form times to the nearest quarter hour when loading. */
export function snapTimeToQuarterHour(hhmm: string): string {
  if (!hhmm) return "";
  const [hRaw, mRaw] = hhmm.split(":");
  const h = Number(hRaw);
  const m = Number(mRaw);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  let total = h * 60 + m;
  total = Math.round(total / 15) * 15;
  if (total >= 24 * 60) total = 23 * 60 + 45;
  const nh = Math.floor(total / 60);
  const nm = total % 60;
  return `${pad2(nh)}:${pad2(nm)}`;
}
