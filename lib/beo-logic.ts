import type {
  BeoEvent,
  BeoTotals,
  DietaryEntry,
  TimelineItem,
} from "./types";
import { computeLayoutTotals, normalizeFloorPlan } from "./floorplan";

export const SUPPORTED_CURRENCIES = [
  "INR",
  "USD",
  "SGD",
  "GBP",
  "EUR",
  "AED",
  "AUD",
] as const;

export function computeBeoTotals(event: BeoEvent): BeoTotals {
  const headcount = event.guaranteedGuests ?? event.expectedGuests;

  let selectedFoodPerGuest = 0;
  let selectedBeveragePerGuest = 0;
  let selectedAddonPerGuest = 0;
  let selectedCount = 0;

  for (const item of event.menuOptions) {
    if (!item.selected) continue;
    selectedCount += 1;
    if (item.category === "food") selectedFoodPerGuest += item.pricePerGuest;
    else if (item.category === "beverage")
      selectedBeveragePerGuest += item.pricePerGuest;
    else selectedAddonPerGuest += item.pricePerGuest;
  }

  const totalPerGuest =
    selectedFoodPerGuest + selectedBeveragePerGuest + selectedAddonPerGuest;
  const fnbTotal = Math.round(totalPerGuest * headcount * 100) / 100;
  const rentalTotal = computeLayoutTotals(
    normalizeFloorPlan(event.floorPlan),
    headcount,
    event.currency
  ).rentalTotal;
  const estimatedTotal = Math.round((fnbTotal + rentalTotal) * 100) / 100;
  const depositPercent = Math.min(
    100,
    Math.max(0, Number(event.depositPercent) || 0)
  );
  const depositAmount =
    Math.round(estimatedTotal * (depositPercent / 100) * 100) / 100;
  const remainingBalance =
    Math.round((estimatedTotal - depositAmount) * 100) / 100;

  let severeAllergyCount = 0;
  let intoleranceCount = 0;
  let preferenceCount = 0;

  for (const d of event.dietaryEntries) {
    const qty = Math.max(0, Number(d.count) || 0);
    if (d.severity === "allergy_severe") severeAllergyCount += qty;
    else if (d.severity === "intolerance") intoleranceCount += qty;
    else preferenceCount += qty;
  }

  return {
    headcount,
    selectedFoodPerGuest,
    selectedBeveragePerGuest,
    selectedAddonPerGuest,
    totalPerGuest,
    fnbTotal,
    rentalTotal,
    estimatedTotal,
    depositPercent,
    depositAmount,
    remainingBalance,
    selectedCount,
    severeAllergyCount,
    intoleranceCount,
    preferenceCount,
    totalDietaryMeals: severeAllergyCount + intoleranceCount + preferenceCount,
  };
}

export function formatCurrency(amount: number, currency = "INR"): string {
  const code = (currency || "INR").toUpperCase();
  const locale = code === "INR" ? "en-IN" : "en-US";
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: code,
      maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
    }).format(amount);
  } catch {
    return `${code} ${amount.toLocaleString(locale)}`;
  }
}

export function formatDisplayDate(isoDate: string): string {
  if (!isoDate) return "";
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function formatTime12h(hhmm: string): string {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(hhmm)) return hhmm;
  const [hRaw, m] = hhmm.split(":").map(Number);
  const period = hRaw >= 12 ? "PM" : "AM";
  const h12 = hRaw % 12 === 0 ? 12 : hRaw % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

export function shiftTimeString(hhmm: string, deltaMinutes: number): string {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(hhmm)) return hhmm;
  const [h, m] = hhmm.split(":").map(Number);
  const total = ((h * 60 + m + deltaMinutes) % 1440 + 1440) % 1440;
  const newH = Math.floor(total / 60);
  const newM = total % 60;
  return `${String(newH).padStart(2, "0")}:${String(newM).padStart(2, "0")}`;
}

export function timeToMinutes(hhmm: string): number {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(hhmm)) return 0;
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function sortTimeline(items: TimelineItem[]): TimelineItem[] {
  return [...items].sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time));
}

export function slugifyEvent(name: string, date: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  const datePart = (date || "").replace(/[^0-9-]/g, "");
  const suffix = Math.random().toString(36).slice(2, 6);
  return [base || "event", datePart, suffix].filter(Boolean).join("-");
}

export function makeId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function diffBeoFields(
  prev: BeoEvent,
  next: BeoEvent,
  nextVersion: number
): {
  changedFields: string[];
  taggedDietary: DietaryEntry[];
  taggedTimeline: TimelineItem[];
} {
  const changedFields: string[] = [];

  if (
    prev.expectedGuests !== next.expectedGuests ||
    prev.guaranteedGuests !== next.guaranteedGuests
  ) {
    changedFields.push("guest_count");
  }

  if (
    prev.eventDate !== next.eventDate ||
    prev.startTime !== next.startTime ||
    prev.endTime !== next.endTime ||
    prev.roomName !== next.roomName
  ) {
    changedFields.push("event_schedule");
  }

  if (prev.roomSetup !== next.roomSetup) {
    changedFields.push("room_setup");
  }

  if (prev.avNotes !== next.avNotes) {
    changedFields.push("av_notes");
  }

  if (JSON.stringify(prev.menuOptions) !== JSON.stringify(next.menuOptions)) {
    changedFields.push("menu_options");
  }

  const prevDietMap = new Map(prev.dietaryEntries.map((d) => [d.id, d]));
  let dietChanged = prev.dietaryEntries.length !== next.dietaryEntries.length;
  const taggedDietary = next.dietaryEntries.map((item) => {
    const old = prevDietMap.get(item.id);
    const same =
      old &&
      old.restriction === item.restriction &&
      old.severity === item.severity &&
      old.count === item.count &&
      (old.guestName || "") === (item.guestName || "") &&
      (old.notes || "") === (item.notes || "");
    if (!same) {
      dietChanged = true;
      return { ...item, changedInVersion: nextVersion };
    }
    return item;
  });
  if (dietChanged) changedFields.push("dietary_entries");

  const prevTimeMap = new Map(prev.timelineItems.map((t) => [t.id, t]));
  let timeChanged = prev.timelineItems.length !== next.timelineItems.length;
  const taggedTimeline = sortTimeline(next.timelineItems).map((item) => {
    const old = prevTimeMap.get(item.id);
    const same =
      old &&
      old.time === item.time &&
      old.title === item.title &&
      old.owner === item.owner &&
      old.details === item.details;
    if (!same) {
      timeChanged = true;
      return { ...item, changedInVersion: nextVersion };
    }
    return item;
  });
  if (timeChanged) changedFields.push("timeline_items");

  if (prev.clientNotes !== next.clientNotes) {
    changedFields.push("client_notes");
  }

  if (JSON.stringify(prev.floorPlan) !== JSON.stringify(next.floorPlan)) {
    changedFields.push("floor_plan");
  }

  if (prev.status !== next.status) {
    changedFields.push("status");
  }

  return { changedFields, taggedDietary, taggedTimeline };
}

export function buildBaseUrl(req: Request): string {
  const envUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  const proto =
    req.headers.get("x-forwarded-proto") ||
    (host && (host.startsWith("localhost") || host.startsWith("127.0.0.1"))
      ? "http"
      : "https");

  if (host) {
    return `${proto}://${host}`.replace(/\/+$/, "");
  }
  if (envUrl) {
    return envUrl.replace(/\/+$/, "");
  }
  return new URL(req.url).origin.replace(/\/+$/, "");
}

export function buildEventUrls(baseUrl: string, event: Pick<BeoEvent, "id" | "slug">) {
  const clean = baseUrl.replace(/\/+$/, "");
  return {
    editorUrl: `${clean}/events/${event.id}`,
    clientPortalUrl: `${clean}/e/${event.slug}`,
    kitchenRunsheetUrl: `${clean}/e/${event.slug}/runsheet`,
  };
}
