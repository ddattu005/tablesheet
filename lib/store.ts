import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";
import type {
  BeoEvent,
  BeoRevision,
  ClientActionPayload,
  CreateBeoInput,
  RevisionActor,
  UpdateBeoPatch,
} from "./types";
import {
  diffBeoFields,
  makeId,
  slugifyEvent,
  sortTimeline,
} from "./beo-logic";
import { normalizeFloorPlan } from "./floorplan";
import { getSeedData } from "./seed";

interface LocalDbShape {
  events: BeoEvent[];
  revisions: BeoRevision[];
}

function getSupabaseConfig(): { url: string; key: string } | null {
  const url =
    process.env.SUPABASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (url && key && url.startsWith("http")) {
    return { url, key };
  }
  return null;
}

export function getStorageMode(): "supabase" | "local_file" {
  return getSupabaseConfig() ? "supabase" : "local_file";
}

let cachedSupabase: SupabaseClient | null = null;
function getSupabase(): SupabaseClient {
  if (cachedSupabase) return cachedSupabase;
  const cfg = getSupabaseConfig();
  if (!cfg) throw new Error("Supabase is not configured");
  cachedSupabase = createClient(cfg.url, cfg.key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cachedSupabase;
}

// Local file fallback (uses data/tablesheet-db.json, falls back to /tmp if RO)
let resolvedDbPath: string | null = null;
async function getLocalDbPath(): Promise<string> {
  if (resolvedDbPath) return resolvedDbPath;
  const preferredDir = path.join(process.cwd(), "data");
  try {
    await fs.mkdir(preferredDir, { recursive: true });
    const testPath = path.join(preferredDir, ".write-check");
    await fs.writeFile(testPath, "ok", "utf8");
    await fs.unlink(testPath);
    resolvedDbPath = path.join(preferredDir, "tablesheet-db.json");
    return resolvedDbPath;
  } catch {
    resolvedDbPath = path.join("/tmp", "tablesheet-db.json");
    return resolvedDbPath;
  }
}

function normalizeEvent(e: BeoEvent): BeoEvent {
  const depositPercent =
    typeof e.depositPercent === "number" ? e.depositPercent : 25;
  const depositStatus =
    e.depositStatus || (depositPercent > 0 ? "pending" : "not_required");
  return {
    ...e,
    depositPercent,
    depositStatus,
    depositPaidAt: e.depositPaidAt ?? null,
    depositReference: e.depositReference ?? null,
    floorPlan: normalizeFloorPlan(e.floorPlan),
  };
}

async function readLocalDb(): Promise<LocalDbShape> {
  const dbPath = await getLocalDbPath();
  try {
    const raw = await fs.readFile(dbPath, "utf8");
    const parsed = JSON.parse(raw) as LocalDbShape;
    if (Array.isArray(parsed.events) && Array.isArray(parsed.revisions)) {
      return {
        events: parsed.events.map(normalizeEvent),
        revisions: parsed.revisions,
      };
    }
  } catch {
    // initialize below
  }
  const seeded = getSeedData();
  await writeLocalDb(seeded);
  return seeded;
}

async function writeLocalDb(db: LocalDbShape): Promise<void> {
  const dbPath = await getLocalDbPath();
  await fs.writeFile(dbPath, JSON.stringify(db, null, 2), "utf8");
}

// Supabase row mappers
interface DbEventRow {
  id: string;
  slug: string;
  beo_number: string;
  venue_name: string;
  event_name: string;
  client_name: string;
  client_company: string;
  client_email: string;
  event_date: string;
  start_time: string;
  end_time: string;
  room_name: string;
  room_setup: string;
  av_notes: string;
  expected_guests: number;
  guaranteed_guests: number | null;
  currency: string;
  deposit_percent?: number;
  deposit_status?: BeoEvent["depositStatus"];
  deposit_paid_at?: string | null;
  deposit_reference?: string | null;
  status: BeoEvent["status"];
  version: number;
  menu_options: BeoEvent["menuOptions"];
  dietary_entries: BeoEvent["dietaryEntries"];
  timeline_items: BeoEvent["timelineItems"];
  floor_plan?: BeoEvent["floorPlan"];
  client_notes: string;
  approved_by: string | null;
  approved_at: string | null;
  last_change_summary: string;
  created_at: string;
  updated_at: string;
}

interface DbRevisionRow {
  id: string;
  event_id: string;
  version: number;
  actor: RevisionActor;
  actor_name: string;
  summary: string;
  changed_fields: string[];
  created_at: string;
}

function rowToEvent(r: DbEventRow): BeoEvent {
  return {
    id: r.id,
    slug: r.slug,
    beoNumber: r.beo_number,
    venueName: r.venue_name,
    eventName: r.event_name,
    clientName: r.client_name,
    clientCompany: r.client_company || "",
    clientEmail: r.client_email || "",
    eventDate: r.event_date,
    startTime: r.start_time,
    endTime: r.end_time,
    roomName: r.room_name,
    roomSetup: r.room_setup || "",
    avNotes: r.av_notes || "",
    expectedGuests: Number(r.expected_guests) || 0,
    guaranteedGuests:
      r.guaranteed_guests === null || r.guaranteed_guests === undefined
        ? null
        : Number(r.guaranteed_guests),
    currency: r.currency || "INR",
    depositPercent:
      typeof r.deposit_percent === "number" ? r.deposit_percent : 25,
    depositStatus:
      r.deposit_status ||
      ((typeof r.deposit_percent === "number" ? r.deposit_percent : 25) > 0
        ? "pending"
        : "not_required"),
    depositPaidAt: r.deposit_paid_at ?? null,
    depositReference: r.deposit_reference ?? null,
    status: r.status,
    version: Number(r.version) || 1,
    menuOptions: Array.isArray(r.menu_options) ? r.menu_options : [],
    dietaryEntries: Array.isArray(r.dietary_entries) ? r.dietary_entries : [],
    timelineItems: Array.isArray(r.timeline_items) ? r.timeline_items : [],
    floorPlan: normalizeFloorPlan(r.floor_plan),
    clientNotes: r.client_notes || "",
    approvedBy: r.approved_by,
    approvedAt: r.approved_at,
    lastChangeSummary: r.last_change_summary || "",
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function eventToRow(e: BeoEvent): DbEventRow {
  return {
    id: e.id,
    slug: e.slug,
    beo_number: e.beoNumber,
    venue_name: e.venueName,
    event_name: e.eventName,
    client_name: e.clientName,
    client_company: e.clientCompany,
    client_email: e.clientEmail,
    event_date: e.eventDate,
    start_time: e.startTime,
    end_time: e.endTime,
    room_name: e.roomName,
    room_setup: e.roomSetup,
    av_notes: e.avNotes,
    expected_guests: e.expectedGuests,
    guaranteed_guests: e.guaranteedGuests,
    currency: e.currency,
    deposit_percent: e.depositPercent,
    deposit_status: e.depositStatus,
    deposit_paid_at: e.depositPaidAt,
    deposit_reference: e.depositReference,
    status: e.status,
    version: e.version,
    menu_options: e.menuOptions,
    dietary_entries: e.dietaryEntries,
    timeline_items: e.timelineItems,
    floor_plan: e.floorPlan,
    client_notes: e.clientNotes,
    approved_by: e.approvedBy,
    approved_at: e.approvedAt,
    last_change_summary: e.lastChangeSummary,
    created_at: e.createdAt,
    updated_at: e.updatedAt,
  };
}

function rowToRevision(r: DbRevisionRow): BeoRevision {
  return {
    id: r.id,
    eventId: r.event_id,
    version: Number(r.version) || 1,
    actor: r.actor,
    actorName: r.actor_name,
    summary: r.summary,
    changedFields: Array.isArray(r.changed_fields) ? r.changed_fields : [],
    createdAt: r.created_at,
  };
}

function revisionToRow(r: BeoRevision): DbRevisionRow {
  return {
    id: r.id,
    event_id: r.eventId,
    version: r.version,
    actor: r.actor,
    actor_name: r.actorName,
    summary: r.summary,
    changed_fields: r.changedFields,
    created_at: r.createdAt,
  };
}

async function ensureSupabaseSeeded(): Promise<void> {
  const sb = getSupabase();
  const { count, error } = await sb
    .from("beo_events")
    .select("id", { count: "exact", head: true });
  if (error) return;
  if (count === 0) {
    const seeded = getSeedData();
    await sb.from("beo_events").insert(seeded.events.map(eventToRow));
    await sb.from("beo_revisions").insert(
      seeded.revisions.map((r) => ({
        ...revisionToRow(r),
        id: crypto.randomUUID(),
      }))
    );
  }
}

function generateBeoNumber(existing: BeoEvent[]): string {
  const year = new Date().getFullYear();
  let maxNum = 109;
  for (const e of existing) {
    const m = e.beoNumber.match(/(\d+)$/);
    if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
  }
  return `BEO-${year}-${maxNum + 1}`;
}

export async function listEvents(): Promise<BeoEvent[]> {
  if (getStorageMode() === "supabase") {
    await ensureSupabaseSeeded();
    const { data, error } = await getSupabase()
      .from("beo_events")
      .select("*")
      .order("event_date", { ascending: true });
    if (error) throw error;
    return (data as DbEventRow[]).map(rowToEvent);
  }
  const db = await readLocalDb();
  return [...db.events].sort((a, b) => a.eventDate.localeCompare(b.eventDate));
}

export async function getEventByIdOrSlug(
  identifier: string
): Promise<BeoEvent | null> {
  const clean = identifier.trim();
  if (!clean) return null;

  if (getStorageMode() === "supabase") {
    await ensureSupabaseSeeded();
    const sb = getSupabase();
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        clean
      );
    let query = sb.from("beo_events").select("*");
    if (isUuid) query = query.eq("id", clean);
    else if (clean.toUpperCase().startsWith("BEO-"))
      query = query.ilike("beo_number", clean);
    else query = query.eq("slug", clean);

    const { data, error } = await query.maybeSingle();
    if (error) throw error;
    return data ? rowToEvent(data as DbEventRow) : null;
  }

  const db = await readLocalDb();
  return (
    db.events.find(
      (e) =>
        e.id === clean ||
        e.slug === clean ||
        e.beoNumber.toLowerCase() === clean.toLowerCase()
    ) || null
  );
}

export async function getEventRevisions(
  eventId: string
): Promise<BeoRevision[]> {
  if (getStorageMode() === "supabase") {
    const { data, error } = await getSupabase()
      .from("beo_revisions")
      .select("*")
      .eq("event_id", eventId)
      .order("version", { ascending: false });
    if (error) throw error;
    return (data as DbRevisionRow[]).map(rowToRevision);
  }
  const db = await readLocalDb();
  return db.revisions
    .filter((r) => r.eventId === eventId)
    .sort((a, b) => b.version - a.version);
}

export async function createEvent(
  input: CreateBeoInput,
  actor: RevisionActor = "venue_manager",
  actorName = "Venue Manager"
): Promise<BeoEvent> {
  const existing = await listEvents();
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  const slug = slugifyEvent(input.eventName, input.eventDate);
  const beoNumber = generateBeoNumber(existing);

  const event: BeoEvent = {
    id,
    slug,
    beoNumber,
    venueName: input.venueName?.trim() || "The Conservatory House, Hyderabad",
    eventName: input.eventName.trim(),
    clientName: input.clientName.trim(),
    clientCompany: input.clientCompany?.trim() || "",
    clientEmail: input.clientEmail?.trim() || "",
    eventDate: input.eventDate,
    startTime: input.startTime || "18:00",
    endTime: input.endTime || "22:00",
    roomName: input.roomName.trim(),
    roomSetup: input.roomSetup?.trim() || "",
    avNotes: input.avNotes?.trim() || "",
    expectedGuests: Math.max(1, Math.round(input.expectedGuests)),
    guaranteedGuests:
      input.guaranteedGuests === undefined || input.guaranteedGuests === null
        ? null
        : Math.max(1, Math.round(input.guaranteedGuests)),
    currency: (input.currency || "INR").toUpperCase(),
    depositPercent: Math.min(
      100,
      Math.max(0, Number(input.depositPercent ?? 25))
    ),
    depositStatus:
      Math.min(100, Math.max(0, Number(input.depositPercent ?? 25))) > 0
        ? "pending"
        : "not_required",
    depositPaidAt: null,
    depositReference: null,
    status: input.status || "awaiting_client",
    version: 1,
    menuOptions: (input.menuOptions || []).map((m) => ({
      ...m,
      id: m.id || makeId("opt"),
      pricePerGuest: Math.max(0, Number(m.pricePerGuest) || 0),
      dietaryTags: m.dietaryTags || [],
    })),
    dietaryEntries: (input.dietaryEntries || []).map((d) => ({
      ...d,
      id: d.id || makeId("diet"),
      count: Math.max(1, Math.round(Number(d.count) || 1)),
    })),
    timelineItems: sortTimeline(
      (input.timelineItems || []).map((t) => ({
        ...t,
        id: t.id || makeId("tl"),
      }))
    ),
    floorPlan: normalizeFloorPlan(input.floorPlan),
    clientNotes: input.clientNotes?.trim() || "",
    approvedBy: null,
    approvedAt: null,
    lastChangeSummary: `Initial BEO created by ${actorName}.`,
    createdAt: now,
    updatedAt: now,
  };

  const revision: BeoRevision = {
    id: crypto.randomUUID(),
    eventId: event.id,
    version: 1,
    actor,
    actorName,
    summary: event.lastChangeSummary,
    changedFields: [
      "event_schedule",
      ...(event.menuOptions.length ? ["menu_options"] : []),
      ...(event.dietaryEntries.length ? ["dietary_entries"] : []),
      ...(event.timelineItems.length ? ["timeline_items"] : []),
    ],
    createdAt: now,
  };

  if (getStorageMode() === "supabase") {
    const sb = getSupabase();
    const { error } = await sb.from("beo_events").insert(eventToRow(event));
    if (error) throw error;
    await sb.from("beo_revisions").insert(revisionToRow(revision));
    return event;
  }

  const db = await readLocalDb();
  db.events.push(event);
  db.revisions.push(revision);
  await writeLocalDb(db);
  return event;
}

export async function updateEvent(
  identifier: string,
  patch: UpdateBeoPatch,
  actor: RevisionActor = "venue_manager",
  actorName = "Venue Manager",
  customSummary?: string
): Promise<{ event: BeoEvent; revision: BeoRevision } | null> {
  const prev = await getEventByIdOrSlug(identifier);
  if (!prev) return null;

  const now = new Date().toISOString();
  const nextVersion = prev.version + 1;

  // Hard guardrail: Claude MCP can never approve/lock a BEO on behalf of a human client.
  let safeStatus = patch.status ?? prev.status;
  if (actor === "claude_mcp" && safeStatus === "approved_locked") {
    safeStatus = prev.status === "approved_locked" ? "awaiting_client" : prev.status;
  }

  const mergedCandidate: BeoEvent = {
    ...prev,
    venueName: patch.venueName ?? prev.venueName,
    eventName: patch.eventName ?? prev.eventName,
    clientName: patch.clientName ?? prev.clientName,
    clientCompany: patch.clientCompany ?? prev.clientCompany,
    clientEmail: patch.clientEmail ?? prev.clientEmail,
    eventDate: patch.eventDate ?? prev.eventDate,
    startTime: patch.startTime ?? prev.startTime,
    endTime: patch.endTime ?? prev.endTime,
    roomName: patch.roomName ?? prev.roomName,
    roomSetup: patch.roomSetup ?? prev.roomSetup,
    avNotes: patch.avNotes ?? prev.avNotes,
    expectedGuests:
      patch.expectedGuests !== undefined
        ? Math.max(1, Math.round(patch.expectedGuests))
        : prev.expectedGuests,
    guaranteedGuests:
      patch.guaranteedGuests !== undefined
        ? patch.guaranteedGuests === null
          ? null
          : Math.max(1, Math.round(patch.guaranteedGuests))
        : prev.guaranteedGuests,
    currency: patch.currency ? patch.currency.toUpperCase() : prev.currency,
    depositPercent:
      patch.depositPercent !== undefined
        ? Math.min(100, Math.max(0, Number(patch.depositPercent) || 0))
        : prev.depositPercent,
    depositStatus:
      prev.depositStatus === "held_stripe" || prev.depositStatus === "held_demo"
        ? prev.depositStatus
        : (patch.depositPercent !== undefined
            ? Math.min(100, Math.max(0, Number(patch.depositPercent) || 0))
            : prev.depositPercent) === 0
          ? "not_required"
          : "pending",
    status: safeStatus,
    menuOptions: patch.menuOptions
      ? patch.menuOptions.map((m) => ({
          ...m,
          id: m.id || makeId("opt"),
          pricePerGuest: Math.max(0, Number(m.pricePerGuest) || 0),
          dietaryTags: m.dietaryTags || [],
        }))
      : prev.menuOptions,
    dietaryEntries: patch.dietaryEntries
      ? patch.dietaryEntries.map((d) => ({
          ...d,
          id: d.id || makeId("diet"),
          count: Math.max(1, Math.round(Number(d.count) || 1)),
        }))
      : prev.dietaryEntries,
    timelineItems: patch.timelineItems
      ? sortTimeline(
          patch.timelineItems.map((t) => ({
            ...t,
            id: t.id || makeId("tl"),
          }))
        )
      : prev.timelineItems,
    floorPlan: patch.floorPlan
      ? normalizeFloorPlan(patch.floorPlan)
      : prev.floorPlan,
    clientNotes: patch.clientNotes ?? prev.clientNotes,
    updatedAt: now,
  };

  const { changedFields, taggedDietary, taggedTimeline } = diffBeoFields(
    prev,
    mergedCandidate,
    nextVersion
  );

  // If an approved/locked BEO has operational edits by MCP or manager, reopen for client re-confirmation
  const nonStatusChanges = changedFields.filter((f) => f !== "status");
  let finalStatus = mergedCandidate.status;
  let approvedBy = prev.approvedBy;
  let approvedAt = prev.approvedAt;

  if (
    prev.status === "approved_locked" &&
    nonStatusChanges.length > 0 &&
    actor !== "client_host"
  ) {
    finalStatus = "awaiting_client";
    approvedBy = null;
    approvedAt = null;
  } else if (finalStatus !== "approved_locked") {
    approvedBy = null;
    approvedAt = null;
  }

  const summary =
    customSummary?.trim() ||
    (changedFields.length > 0
      ? `Updated ${changedFields.map((f) => f.replace(/_/g, " ")).join(", ")}.`
      : `Saved revision v${nextVersion}.`);

  const updated: BeoEvent = {
    ...mergedCandidate,
    status: finalStatus,
    approvedBy,
    approvedAt,
    version: nextVersion,
    dietaryEntries: taggedDietary,
    timelineItems: taggedTimeline,
    lastChangeSummary: summary,
    updatedAt: now,
  };

  const revision: BeoRevision = {
    id: crypto.randomUUID(),
    eventId: prev.id,
    version: nextVersion,
    actor,
    actorName,
    summary,
    changedFields: changedFields.length ? changedFields : ["details"],
    createdAt: now,
  };

  if (getStorageMode() === "supabase") {
    const sb = getSupabase();
    const { error } = await sb
      .from("beo_events")
      .update(eventToRow(updated))
      .eq("id", prev.id);
    if (error) throw error;
    await sb.from("beo_revisions").insert(revisionToRow(revision));
    return { event: updated, revision };
  }

  const db = await readLocalDb();
  const idx = db.events.findIndex((e) => e.id === prev.id);
  if (idx === -1) return null;
  db.events[idx] = updated;
  db.revisions.push(revision);
  await writeLocalDb(db);
  return { event: updated, revision };
}

export async function applyClientAction(
  identifier: string,
  payload: ClientActionPayload
): Promise<{ event: BeoEvent; revision: BeoRevision } | null> {
  const prev = await getEventByIdOrSlug(identifier);
  if (!prev) return null;

  const signer = payload.signerName.trim() || prev.clientName;
  const now = new Date().toISOString();
  const nextVersion = prev.version + 1;

  const updatedMenu = payload.selectedMenuIds
    ? prev.menuOptions.map((m) => ({
        ...m,
        selected: payload.selectedMenuIds!.includes(m.id),
      }))
    : prev.menuOptions;

  const candidate: BeoEvent = {
    ...prev,
    guaranteedGuests:
      payload.guaranteedGuests !== undefined
        ? payload.guaranteedGuests === null
          ? null
          : Math.max(1, Math.round(payload.guaranteedGuests))
        : prev.guaranteedGuests,
    menuOptions: updatedMenu,
    dietaryEntries: payload.dietaryEntries
      ? payload.dietaryEntries.map((d) => ({
          ...d,
          id: d.id || makeId("diet"),
          count: Math.max(1, Math.round(Number(d.count) || 1)),
        }))
      : prev.dietaryEntries,
    clientNotes:
      payload.clientNotes !== undefined ? payload.clientNotes : prev.clientNotes,
    status:
      payload.action === "approve"
        ? "approved_locked"
        : payload.action === "request_changes"
          ? "changes_requested"
          : prev.status,
    updatedAt: now,
  };

  const { changedFields, taggedDietary, taggedTimeline } = diffBeoFields(
    prev,
    candidate,
    nextVersion
  );

  const summary =
    payload.action === "approve"
      ? `Approved & locked final BEO by ${signer}${
          candidate.guaranteedGuests ? ` (${candidate.guaranteedGuests} guaranteed guests)` : ""
        }.`
      : payload.action === "request_changes"
        ? `${signer} requested changes: ${
            payload.clientNotes?.trim().slice(0, 120) || "see client notes."
          }`
        : `${signer} saved menu & dietary selections.`;

  const updated: BeoEvent = {
    ...candidate,
    version: nextVersion,
    dietaryEntries: taggedDietary,
    timelineItems: taggedTimeline,
    approvedBy: payload.action === "approve" ? signer : null,
    approvedAt: payload.action === "approve" ? now : null,
    lastChangeSummary: summary,
    updatedAt: now,
  };

  const revision: BeoRevision = {
    id: crypto.randomUUID(),
    eventId: prev.id,
    version: nextVersion,
    actor: "client_host",
    actorName: signer,
    summary,
    changedFields: changedFields.length ? changedFields : ["status"],
    createdAt: now,
  };

  if (getStorageMode() === "supabase") {
    const sb = getSupabase();
    const { error } = await sb
      .from("beo_events")
      .update(eventToRow(updated))
      .eq("id", prev.id);
    if (error) throw error;
    await sb.from("beo_revisions").insert(revisionToRow(revision));
    return { event: updated, revision };
  }

  const db = await readLocalDb();
  const idx = db.events.findIndex((e) => e.id === prev.id);
  if (idx === -1) return null;
  db.events[idx] = updated;
  db.revisions.push(revision);
  await writeLocalDb(db);
  return { event: updated, revision };
}

export async function recordDepositHold(
  identifier: string,
  params: {
    mode: "held_stripe" | "held_demo";
    reference: string;
    payerName?: string;
    amountLabel?: string;
  }
): Promise<{ event: BeoEvent; revision: BeoRevision } | null> {
  const prev = await getEventByIdOrSlug(identifier);
  if (!prev) return null;

  const now = new Date().toISOString();
  const nextVersion = prev.version + 1;
  const payer = params.payerName?.trim() || prev.clientName;
  const label = params.amountLabel ? ` (${params.amountLabel})` : "";
  const summary =
    params.mode === "held_stripe"
      ? `Room deposit held via Stripe${label} by ${payer}. Ref: ${params.reference}`
      : `Room deposit held via Stripe Test Mode${label} by ${payer}. Ref: ${params.reference}`;

  const updated: BeoEvent = {
    ...prev,
    depositStatus: params.mode,
    depositPaidAt: now,
    depositReference: params.reference,
    version: nextVersion,
    lastChangeSummary: summary,
    updatedAt: now,
  };

  const revision: BeoRevision = {
    id: crypto.randomUUID(),
    eventId: prev.id,
    version: nextVersion,
    actor: "client_host",
    actorName: payer,
    summary,
    changedFields: ["deposit_status"],
    createdAt: now,
  };

  if (getStorageMode() === "supabase") {
    const sb = getSupabase();
    const { error } = await sb
      .from("beo_events")
      .update(eventToRow(updated))
      .eq("id", prev.id);
    if (error) throw error;
    await sb.from("beo_revisions").insert(revisionToRow(revision));
    return { event: updated, revision };
  }

  const db = await readLocalDb();
  const idx = db.events.findIndex((e) => e.id === prev.id);
  if (idx === -1) return null;
  db.events[idx] = updated;
  db.revisions.push(revision);
  await writeLocalDb(db);
  return { event: updated, revision };
}

export async function deleteEvent(identifier: string): Promise<boolean> {
  const prev = await getEventByIdOrSlug(identifier);
  if (!prev) return false;

  if (getStorageMode() === "supabase") {
    const { error } = await getSupabase()
      .from("beo_events")
      .delete()
      .eq("id", prev.id);
    if (error) throw error;
    return true;
  }

  const db = await readLocalDb();
  const before = db.events.length;
  db.events = db.events.filter((e) => e.id !== prev.id);
  db.revisions = db.revisions.filter((r) => r.eventId !== prev.id);
  await writeLocalDb(db);
  return db.events.length < before;
}
