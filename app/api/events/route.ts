import { NextResponse } from "next/server";
import { z } from "zod";
import { createEvent, listEvents } from "@/lib/store";
import { buildBaseUrl, buildEventUrls, computeBeoTotals } from "@/lib/beo-logic";

export const dynamic = "force-dynamic";

const menuItemSchema = z.object({
  id: z.string().optional(),
  category: z.enum(["food", "beverage", "addon"]),
  name: z.string().min(1),
  description: z.string().default(""),
  pricePerGuest: z.number().min(0),
  selected: z.boolean().default(true),
  dietaryTags: z.array(z.string()).default([]),
});

const dietarySchema = z.object({
  id: z.string().optional(),
  guestName: z.string().optional(),
  restriction: z.string().min(1),
  severity: z.enum(["allergy_severe", "intolerance", "preference"]),
  count: z.number().int().min(1),
  notes: z.string().optional(),
});

const timelineSchema = z.object({
  id: z.string().optional(),
  time: z.string().min(1),
  title: z.string().min(1),
  owner: z.enum(["kitchen", "banquet", "bar", "av", "vendor"]),
  details: z.string().default(""),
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

const createEventSchema = z.object({
  venueName: z.string().optional(),
  eventName: z.string().min(1),
  clientName: z.string().min(1),
  clientCompany: z.string().optional(),
  clientEmail: z.string().optional(),
  eventDate: z.string().min(4),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  roomName: z.string().min(1),
  roomSetup: z.string().optional(),
  avNotes: z.string().optional(),
  expectedGuests: z.number().int().min(1),
  guaranteedGuests: z.number().int().min(1).nullable().optional(),
  currency: z.string().optional(),
  depositPercent: z.number().min(0).max(100).optional(),
  status: z.enum(["draft", "awaiting_client", "changes_requested"]).optional(),
  menuOptions: z.array(menuItemSchema).optional(),
  dietaryEntries: z.array(dietarySchema).optional(),
  timelineItems: z.array(timelineSchema).optional(),
  floorPlan: floorPlanSchema.optional(),
  clientNotes: z.string().optional(),
});

export async function GET(req: Request) {
  try {
    const events = await listEvents();
    const baseUrl = buildBaseUrl(req);
    return NextResponse.json({
      events: events.map((event) => ({
        ...event,
        totals: computeBeoTotals(event),
        urls: buildEventUrls(baseUrl, event),
      })),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to list events" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = createEventSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid BEO payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const created = await createEvent(parsed.data, "venue_manager", "Venue Manager");
    const baseUrl = buildBaseUrl(req);
    return NextResponse.json(
      {
        event: created,
        totals: computeBeoTotals(created),
        urls: buildEventUrls(baseUrl, created),
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create event" },
      { status: 500 }
    );
  }
}
