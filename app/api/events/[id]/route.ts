import { NextResponse } from "next/server";
import { z } from "zod";
import {
  deleteEvent,
  getEventByIdOrSlug,
  getEventRevisions,
  updateEvent,
} from "@/lib/store";
import { buildBaseUrl, buildEventUrls, computeBeoTotals } from "@/lib/beo-logic";

export const dynamic = "force-dynamic";

const menuItemSchema = z.object({
  id: z.string(),
  category: z.enum(["food", "beverage", "addon"]),
  name: z.string().min(1),
  description: z.string().default(""),
  pricePerGuest: z.number().min(0),
  selected: z.boolean(),
  dietaryTags: z.array(z.string()).default([]),
});

const dietarySchema = z.object({
  id: z.string(),
  guestName: z.string().optional(),
  restriction: z.string().min(1),
  severity: z.enum(["allergy_severe", "intolerance", "preference"]),
  count: z.number().int().min(1),
  notes: z.string().optional(),
  changedInVersion: z.number().optional(),
});

const timelineSchema = z.object({
  id: z.string(),
  time: z.string().min(1),
  title: z.string().min(1),
  owner: z.enum(["kitchen", "banquet", "bar", "av", "vendor"]),
  details: z.string().default(""),
  changedInVersion: z.number().optional(),
});

const floorPlanSchema = z.object({
  version: z.literal(1).optional(),
  room: z.object({ w: z.number(), h: z.number() }).optional(),
  items: z.array(
    z
      .object({
        id: z.string().optional(),
        type: z.enum([
          "round",
          "rect",
          "cocktail",
          "stage",
          "bar",
          "buffet",
          "dance",
          "av",
        ]),
      })
      .passthrough()
  ),
});

const patchSchema = z.object({
  venueName: z.string().optional(),
  eventName: z.string().optional(),
  clientName: z.string().optional(),
  clientCompany: z.string().optional(),
  clientEmail: z.string().optional(),
  eventDate: z.string().optional(),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  roomName: z.string().optional(),
  roomSetup: z.string().optional(),
  avNotes: z.string().optional(),
  expectedGuests: z.number().int().min(1).optional(),
  guaranteedGuests: z.number().int().min(1).nullable().optional(),
  currency: z.string().optional(),
  depositPercent: z.number().min(0).max(100).optional(),
  status: z
    .enum(["draft", "awaiting_client", "changes_requested", "approved_locked"])
    .optional(),
  menuOptions: z.array(menuItemSchema).optional(),
  dietaryEntries: z.array(dietarySchema).optional(),
  timelineItems: z.array(timelineSchema).optional(),
  floorPlan: floorPlanSchema.optional(),
  clientNotes: z.string().optional(),
  summary: z.string().optional(),
});

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const event = await getEventByIdOrSlug(id);
    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }
    const revisions = await getEventRevisions(event.id);
    const baseUrl = buildBaseUrl(req);
    return NextResponse.json({
      event,
      revisions,
      totals: computeBeoTotals(event),
      urls: buildEventUrls(baseUrl, event),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load event" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid update payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const { summary, ...patch } = parsed.data;
    const result = await updateEvent(
      id,
      patch,
      "venue_manager",
      "Venue Manager",
      summary
    );
    if (!result) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }
    const revisions = await getEventRevisions(result.event.id);
    const baseUrl = buildBaseUrl(req);
    return NextResponse.json({
      event: result.event,
      revision: result.revision,
      revisions,
      totals: computeBeoTotals(result.event),
      urls: buildEventUrls(baseUrl, result.event),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update event" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const deleted = await deleteEvent(id);
    if (!deleted) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete event" },
      { status: 500 }
    );
  }
}
