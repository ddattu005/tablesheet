import type {
  FloorItem,
  FloorItemType,
  FloorPlan,
  FloorPlanInput,
  FloorRotation,
  LayoutTotals,
  RentalLine,
} from "./types";

export interface FloorCatalogEntry {
  label: string;
  shortLabel: string;
  w: number;
  h: number;
  defaultSeats: number;
  tablePrice: number;
  seatChairPrice: number;
  linenPrice: number;
  isTable: boolean;
}

export const FLOOR_CATALOG: Record<FloorItemType, FloorCatalogEntry> = {
  round: {
    label: "Round table (10-top)",
    shortLabel: "Round",
    w: 1.8,
    h: 1.8,
    defaultSeats: 10,
    tablePrice: 25,
    seatChairPrice: 6,
    linenPrice: 15,
    isTable: true,
  },
  rect: {
    label: "Rectangular table",
    shortLabel: "Rect",
    w: 2.4,
    h: 0.9,
    defaultSeats: 6,
    tablePrice: 20,
    seatChairPrice: 6,
    linenPrice: 12,
    isTable: true,
  },
  cocktail: {
    label: "Cocktail high-top",
    shortLabel: "High-top",
    w: 0.8,
    h: 0.8,
    defaultSeats: 0,
    tablePrice: 18,
    seatChairPrice: 0,
    linenPrice: 10,
    isTable: true,
  },
  stage: {
    label: "Stage",
    shortLabel: "Stage",
    w: 4,
    h: 2.5,
    defaultSeats: 0,
    tablePrice: 350,
    seatChairPrice: 0,
    linenPrice: 0,
    isTable: false,
  },
  bar: {
    label: "Bar",
    shortLabel: "Bar",
    w: 3,
    h: 1,
    defaultSeats: 0,
    tablePrice: 250,
    seatChairPrice: 0,
    linenPrice: 0,
    isTable: false,
  },
  buffet: {
    label: "Buffet station",
    shortLabel: "Buffet",
    w: 3,
    h: 1,
    defaultSeats: 0,
    tablePrice: 120,
    seatChairPrice: 0,
    linenPrice: 0,
    isTable: false,
  },
  dance: {
    label: "Dance floor",
    shortLabel: "Dance",
    w: 5,
    h: 5,
    defaultSeats: 0,
    tablePrice: 400,
    seatChairPrice: 0,
    linenPrice: 0,
    isTable: false,
  },
  av: {
    label: "AV booth",
    shortLabel: "AV",
    w: 2,
    h: 1.5,
    defaultSeats: 0,
    tablePrice: 150,
    seatChairPrice: 0,
    linenPrice: 0,
    isTable: false,
  },
};

export const FLOOR_ITEM_TYPES = Object.keys(FLOOR_CATALOG) as FloorItemType[];

export const DEFAULT_ROOM = { w: 20, h: 14 };
export const GRID = 0.5;
const CHAIR_CLEARANCE = 0.4;

function makeFpId(): string {
  return `fp_${Math.random().toString(36).slice(2, 10)}`;
}

export function snap(v: number): number {
  return Math.round(v / GRID) * GRID;
}

export function coerceRotation(rot: unknown): FloorRotation {
  const n = Number(rot);
  if (!Number.isFinite(n)) return 0;
  const norm = ((Math.round(n / 90) * 90) % 360 + 360) % 360;
  if (norm === 90 || norm === 180 || norm === 270) return norm;
  return 0;
}

export function footprint(item: Pick<FloorItem, "w" | "h" | "rotation">): {
  w: number;
  h: number;
} {
  return item.rotation % 180 !== 0
    ? { w: item.h, h: item.w }
    : { w: item.w, h: item.h };
}

function clearanceOf(item: Pick<FloorItem, "type">): number {
  return item.type === "round" || item.type === "rect" ? CHAIR_CLEARANCE : 0;
}

export function isOutOfBounds(
  item: FloorItem,
  room: { w: number; h: number }
): boolean {
  const b = footprint(item);
  return (
    !Number.isFinite(item.x) ||
    !Number.isFinite(item.y) ||
    item.x < -0.001 ||
    item.y < -0.001 ||
    item.x + b.w > room.w + 0.001 ||
    item.y + b.h > room.h + 0.001
  );
}

export function overlaps(a: FloorItem, b: FloorItem): boolean {
  const A = footprint(a);
  const B = footprint(b);
  const ca = clearanceOf(a);
  const cb = clearanceOf(b);

  const ax1 = a.x - ca;
  const ay1 = a.y - ca;
  const ax2 = a.x + A.w + ca;
  const ay2 = a.y + A.h + ca;

  const bx1 = b.x - cb;
  const by1 = b.y - cb;
  const bx2 = b.x + B.w + cb;
  const by2 = b.y + B.h + cb;

  return ax1 < bx2 - 0.001 && ax2 > bx1 + 0.001 && ay1 < by2 - 0.001 && ay2 > by1 + 0.001;
}

export function makeFloorItem(
  type: FloorItemType,
  partial?: Partial<FloorItem>,
  existingCountOfTables = 0
): FloorItem {
  const spec = FLOOR_CATALOG[type];
  const defaultLabel =
    type === "round" || type === "rect"
      ? `Table ${existingCountOfTables + 1}`
      : type === "cocktail"
        ? `High-top ${existingCountOfTables + 1}`
        : spec.shortLabel === "AV"
          ? "AV Booth"
          : spec.label;

  const seats =
    typeof partial?.seats === "number" && Number.isFinite(partial.seats)
      ? Math.max(0, Math.round(partial.seats))
      : spec.defaultSeats;

  const w =
    typeof partial?.w === "number" && Number.isFinite(partial.w) && partial.w > 0
      ? partial.w
      : spec.w;
  const h =
    typeof partial?.h === "number" && Number.isFinite(partial.h) && partial.h > 0
      ? partial.h
      : spec.h;

  const item: FloorItem = {
    id: partial?.id?.trim() || makeFpId(),
    type,
    x:
      typeof partial?.x === "number" && Number.isFinite(partial.x)
        ? snap(partial.x)
        : Number.NaN,
    y:
      typeof partial?.y === "number" && Number.isFinite(partial.y)
        ? snap(partial.y)
        : Number.NaN,
    w,
    h,
    rotation: coerceRotation(partial?.rotation),
    seats: type === "round" || type === "rect" ? seats : 0,
    label: partial?.label?.trim() || defaultLabel,
  };

  if (partial?.note && partial.note.trim()) {
    item.note = partial.note.trim();
  }

  return item;
}

export function autoPlaceItems(
  room: { w: number; h: number },
  items: FloorItem[]
): FloorItem[] {
  const placed: FloorItem[] = [];

  for (const raw of items) {
    const hasValidPos =
      Number.isFinite(raw.x) &&
      Number.isFinite(raw.y) &&
      !isOutOfBounds(raw, room);

    if (hasValidPos) {
      placed.push({ ...raw });
      continue;
    }

    const b = footprint(raw);
    const maxX = Math.max(0, room.w - b.w);
    const maxY = Math.max(0, room.h - b.h);
    let found: { x: number; y: number } | null = null;

    outer: for (let y = GRID; y <= maxY + 0.001; y = Math.round((y + GRID) * 100) / 100) {
      for (let x = GRID; x <= maxX + 0.001; x = Math.round((x + GRID) * 100) / 100) {
        const candidate: FloorItem = { ...raw, x, y };
        if (
          !isOutOfBounds(candidate, room) &&
          !placed.some((p) => overlaps(candidate, p))
        ) {
          found = { x, y };
          break outer;
        }
      }
    }

    if (!found) {
      // Fallback: try starting at 0,0 if 0.5m margin was too tight
      outerZero: for (let y = 0; y <= maxY + 0.001; y = Math.round((y + GRID) * 100) / 100) {
        for (let x = 0; x <= maxX + 0.001; x = Math.round((x + GRID) * 100) / 100) {
          const candidate: FloorItem = { ...raw, x, y };
          if (
            !isOutOfBounds(candidate, room) &&
            !placed.some((p) => overlaps(candidate, p))
          ) {
            found = { x, y };
            break outerZero;
          }
        }
      }
    }

    placed.push({
      ...raw,
      x: found ? found.x : 0,
      y: found ? found.y : 0,
    });
  }

  return placed;
}

export function normalizeFloorPlan(raw?: FloorPlanInput | FloorPlan | null): FloorPlan {
  const roomW =
    raw?.room && Number.isFinite(raw.room.w)
      ? Math.min(60, Math.max(4, Math.round(raw.room.w * 2) / 2))
      : DEFAULT_ROOM.w;
  const roomH =
    raw?.room && Number.isFinite(raw.room.h)
      ? Math.min(60, Math.max(4, Math.round(raw.room.h * 2) / 2))
      : DEFAULT_ROOM.h;
  const room = { w: roomW, h: roomH };

  const rawItems = Array.isArray(raw?.items) ? raw.items : [];
  let tableSeq = 0;
  const normalized: FloorItem[] = [];

  for (const it of rawItems) {
    if (!it || !(it.type in FLOOR_CATALOG)) continue;
    const item = makeFloorItem(it.type, it, tableSeq);
    if (FLOOR_CATALOG[it.type].isTable) tableSeq += 1;
    normalized.push(item);
  }

  return {
    version: 1,
    room,
    items: autoPlaceItems(room, normalized),
  };
}

export function currencyRentalMultiplier(currency?: string): number {
  return (currency || "INR").toUpperCase() === "INR" ? 50 : 1;
}

export function computeLayoutTotals(
  plan: FloorPlan,
  headcount: number,
  currency = "INR"
): LayoutTotals {
  const safePlan = normalizeFloorPlan(plan);
  const { items, room } = safePlan;
  const mult = currencyRentalMultiplier(currency);

  let seats = 0;
  let tableCount = 0;
  let linens = 0;
  let roundCount = 0;
  let rectCount = 0;
  let cocktailCount = 0;
  let stageCount = 0;
  let barCount = 0;
  let buffetCount = 0;
  let danceCount = 0;
  let avCount = 0;

  for (const it of items) {
    switch (it.type) {
      case "round":
        roundCount += 1;
        tableCount += 1;
        linens += 1;
        seats += Math.max(0, Math.round(it.seats));
        break;
      case "rect":
        rectCount += 1;
        tableCount += 1;
        linens += 1;
        seats += Math.max(0, Math.round(it.seats));
        break;
      case "cocktail":
        cocktailCount += 1;
        tableCount += 1;
        linens += 1;
        break;
      case "stage":
        stageCount += 1;
        break;
      case "bar":
        barCount += 1;
        break;
      case "buffet":
        buffetCount += 1;
        break;
      case "dance":
        danceCount += 1;
        break;
      case "av":
        avCount += 1;
        break;
    }
  }

  const chairs = seats;
  const rentalLines: RentalLine[] = [];

  const pushLine = (key: string, label: string, qty: number, unitPrice: number) => {
    if (qty <= 0) return;
    rentalLines.push({
      key,
      label,
      qty,
      unitPrice,
      total: Math.round(qty * unitPrice * 100) / 100,
    });
  };

  pushLine("round", "Round tables (10-top)", roundCount, FLOOR_CATALOG.round.tablePrice * mult);
  pushLine("rect", "Rectangular tables", rectCount, FLOOR_CATALOG.rect.tablePrice * mult);
  pushLine("cocktail", "Cocktail high-tops", cocktailCount, FLOOR_CATALOG.cocktail.tablePrice * mult);
  pushLine("chairs", "Chairs", chairs, FLOOR_CATALOG.round.seatChairPrice * mult);

  // Linens priced per table type for exact sum matching
  const linenTotal =
    (roundCount * FLOOR_CATALOG.round.linenPrice +
      rectCount * FLOOR_CATALOG.rect.linenPrice +
      cocktailCount * FLOOR_CATALOG.cocktail.linenPrice) *
    mult;
  if (linens > 0) {
    rentalLines.push({
      key: "linens",
      label: "Linens",
      qty: linens,
      unitPrice: Math.round((linenTotal / linens) * 100) / 100,
      total: Math.round(linenTotal * 100) / 100,
    });
  }

  pushLine("stage", "Stage", stageCount, FLOOR_CATALOG.stage.tablePrice * mult);
  pushLine("bar", "Bar", barCount, FLOOR_CATALOG.bar.tablePrice * mult);
  pushLine("buffet", "Buffet station", buffetCount, FLOOR_CATALOG.buffet.tablePrice * mult);
  pushLine("dance", "Dance floor", danceCount, FLOOR_CATALOG.dance.tablePrice * mult);
  pushLine("av", "AV booth", avCount, FLOOR_CATALOG.av.tablePrice * mult);

  const rentalTotal =
    Math.round(rentalLines.reduce((sum, l) => sum + l.total, 0) * 100) / 100;

  const capacityShortfall = seats > 0 ? Math.max(0, headcount - seats) : 0;

  const outOfBoundsSet = new Set<string>();
  const overlapSet = new Set<string>();

  for (let i = 0; i < items.length; i += 1) {
    if (isOutOfBounds(items[i], room)) outOfBoundsSet.add(items[i].id);
    for (let j = i + 1; j < items.length; j += 1) {
      if (overlaps(items[i], items[j])) {
        overlapSet.add(items[i].id);
        overlapSet.add(items[j].id);
      }
    }
  }

  const flaggedTables = items
    .filter((it) => typeof it.note === "string" && it.note.trim().length > 0)
    .map((it) => ({
      id: it.id,
      label: it.label,
      note: it.note!.trim(),
    }));

  return {
    seats,
    tableCount,
    chairs,
    linens,
    rentalLines,
    rentalTotal,
    capacityShortfall,
    outOfBoundsIds: Array.from(outOfBoundsSet),
    overlapIds: Array.from(overlapSet),
    flaggedTables,
  };
}
