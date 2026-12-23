export type BeoStatus =
  | "draft"
  | "awaiting_client"
  | "changes_requested"
  | "approved_locked";

export type DepositStatus =
  | "not_required"
  | "pending"
  | "held_stripe"
  | "held_demo";

export type MenuCategory = "food" | "beverage" | "addon";

export interface MenuOption {
  id: string;
  category: MenuCategory;
  name: string;
  description: string;
  pricePerGuest: number;
  selected: boolean;
  dietaryTags: string[];
}

export type DietarySeverity = "allergy_severe" | "intolerance" | "preference";

export interface DietaryEntry {
  id: string;
  guestName?: string;
  restriction: string;
  severity: DietarySeverity;
  count: number;
  notes?: string;
  changedInVersion?: number;
}

export type TimelineOwner = "kitchen" | "banquet" | "bar" | "av" | "vendor";

export type FloorItemType =
  | "round"
  | "rect"
  | "cocktail"
  | "stage"
  | "bar"
  | "buffet"
  | "dance"
  | "av";

export type FloorRotation = 0 | 90 | 180 | 270;

export interface FloorItem {
  id: string;
  type: FloorItemType;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: FloorRotation;
  seats: number;
  label: string;
  note?: string;
}

export interface FloorPlan {
  version: 1;
  room: { w: number; h: number };
  items: FloorItem[];
}

export interface RentalLine {
  key: string;
  label: string;
  qty: number;
  unitPrice: number;
  total: number;
}

export interface LayoutTotals {
  seats: number;
  tableCount: number;
  chairs: number;
  linens: number;
  rentalLines: RentalLine[];
  rentalTotal: number;
  capacityShortfall: number;
  outOfBoundsIds: string[];
  overlapIds: string[];
  flaggedTables: Array<{ id: string; label: string; note: string }>;
}

export interface FloorPlanInput {
  version?: 1;
  room?: { w: number; h: number };
  items?: Array<Partial<FloorItem> & { type: FloorItemType }>;
}

export interface TimelineItem {
  id: string;
  time: string;
  title: string;
  owner: TimelineOwner;
  details: string;
  changedInVersion?: number;
}

export interface BeoEvent {
  id: string;
  slug: string;
  beoNumber: string;
  venueName: string;
  eventName: string;
  clientName: string;
  clientCompany: string;
  clientEmail: string;
  eventDate: string;
  startTime: string;
  endTime: string;
  roomName: string;
  roomSetup: string;
  avNotes: string;
  expectedGuests: number;
  guaranteedGuests: number | null;
  currency: string;
  depositPercent: number;
  depositStatus: DepositStatus;
  depositPaidAt: string | null;
  depositReference: string | null;
  status: BeoStatus;
  version: number;
  menuOptions: MenuOption[];
  dietaryEntries: DietaryEntry[];
  timelineItems: TimelineItem[];
  floorPlan: FloorPlan;
  clientNotes: string;
  approvedBy: string | null;
  approvedAt: string | null;
  lastChangeSummary: string;
  createdAt: string;
  updatedAt: string;
}

export type RevisionActor = "claude_mcp" | "venue_manager" | "client_host";

export interface BeoRevision {
  id: string;
  eventId: string;
  version: number;
  actor: RevisionActor;
  actorName: string;
  summary: string;
  changedFields: string[];
  createdAt: string;
}

export interface BeoTotals {
  headcount: number;
  selectedFoodPerGuest: number;
  selectedBeveragePerGuest: number;
  selectedAddonPerGuest: number;
  totalPerGuest: number;
  fnbTotal: number;
  rentalTotal: number;
  estimatedTotal: number;
  depositPercent: number;
  depositAmount: number;
  remainingBalance: number;
  selectedCount: number;
  severeAllergyCount: number;
  intoleranceCount: number;
  preferenceCount: number;
  totalDietaryMeals: number;
}

export interface CreateBeoInput {
  venueName?: string;
  eventName: string;
  clientName: string;
  clientCompany?: string;
  clientEmail?: string;
  eventDate: string;
  startTime?: string;
  endTime?: string;
  roomName: string;
  roomSetup?: string;
  avNotes?: string;
  expectedGuests: number;
  guaranteedGuests?: number | null;
  currency?: string;
  depositPercent?: number;
  status?: Exclude<BeoStatus, "approved_locked">;
  menuOptions?: Array<Omit<MenuOption, "id"> & { id?: string }>;
  dietaryEntries?: Array<Omit<DietaryEntry, "id"> & { id?: string }>;
  timelineItems?: Array<Omit<TimelineItem, "id"> & { id?: string }>;
  floorPlan?: FloorPlanInput;
  clientNotes?: string;
}

export interface UpdateBeoPatch {
  venueName?: string;
  eventName?: string;
  clientName?: string;
  clientCompany?: string;
  clientEmail?: string;
  eventDate?: string;
  startTime?: string;
  endTime?: string;
  roomName?: string;
  roomSetup?: string;
  avNotes?: string;
  expectedGuests?: number;
  guaranteedGuests?: number | null;
  currency?: string;
  depositPercent?: number;
  status?: BeoStatus;
  menuOptions?: MenuOption[];
  dietaryEntries?: DietaryEntry[];
  timelineItems?: TimelineItem[];
  floorPlan?: FloorPlanInput;
  clientNotes?: string;
}

export interface ClientActionPayload {
  action: "approve" | "request_changes" | "save_selections";
  signerName: string;
  guaranteedGuests?: number | null;
  selectedMenuIds?: string[];
  dietaryEntries?: DietaryEntry[];
  clientNotes?: string;
}
