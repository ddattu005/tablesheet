import { createMcpHandler } from "mcp-handler";
import { z } from "zod";
import {
  createEvent,
  getEventByIdOrSlug,
  getEventRevisions,
  listEvents,
  updateEvent,
} from "@/lib/store";
import {
  buildBaseUrl,
  buildEventUrls,
  computeBeoTotals,
  makeId,
  shiftTimeString,
  sortTimeline,
  timeToMinutes,
} from "@/lib/beo-logic";
import { computeLayoutTotals, normalizeFloorPlan } from "@/lib/floorplan";

const floorItemInputSchema = z.object({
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
  label: z.string().optional().describe("e.g. Table 3 or West Stage"),
  seats: z.number().int().min(0).optional().describe("Seat count for round/rect tables"),
  note: z.string().optional().describe("Allergy or VIP note flagged on the kitchen run-sheet"),
  x: z.number().optional().describe("Optional X position in metres; omitted items are auto-placed"),
  y: z.number().optional().describe("Optional Y position in metres; omitted items are auto-placed"),
  rotation: z
    .union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)])
    .optional(),
});

export const maxDuration = 60;
export const dynamic = "force-dynamic";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, Accept, Mcp-Session-Id, mcp-protocol-version, Last-Event-ID",
  "Access-Control-Expose-Headers": "Mcp-Session-Id",
};

function withCors(res: Response): Response {
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS_HEADERS)) {
    headers.set(k, v);
  }
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers,
  });
}

function buildHandler(baseUrl: string) {
  return createMcpHandler(
    (server) => {
    // 1. Create a new live BEO from messy client emails / notes
    server.registerTool(
      "create_event_beo",
      {
        title: "Create Event BEO",
        description:
          "Creates a new live Banquet Event Order (BEO) in TableSheet from structured event details extracted from client emails, PDFs, or tasting notes. Returns the Event Editor URL, shareable zero-login Client Selection Portal URL, and live Kitchen Run-Sheet URL.",
        inputSchema: z.object({
          venueName: z
            .string()
            .optional()
            .describe("Venue name (defaults to The Conservatory House)"),
          eventName: z.string().min(1).describe("Event title"),
          clientName: z
            .string()
            .optional()
            .describe("Primary client contact name (defaults to 'Client TBC' if omitted)"),
          clientCompany: z.string().optional().describe("Client organization"),
          clientEmail: z.string().optional().describe("Client email address"),
          eventDate: z
            .string()
            .optional()
            .describe("Event date in YYYY-MM-DD format (defaults to 14 days from today if omitted)"),
          startTime: z
            .string()
            .optional()
            .describe("Start time in 24h HH:MM format (e.g. 18:00)"),
          endTime: z
            .string()
            .optional()
            .describe("End time in 24h HH:MM format (e.g. 22:00)"),
          roomName: z
            .string()
            .optional()
            .describe("Room or private dining space (defaults to 'Main Dining Room' if omitted)"),
          roomSetup: z
            .string()
            .optional()
            .describe("Table layout, linens, seating, and decor instructions"),
          avNotes: z
            .string()
            .optional()
            .describe("Microphones, screens, lighting, music, and AV setup"),
          expectedGuests: z
            .number()
            .int()
            .positive()
            .optional()
            .describe("Expected guest headcount (defaults to 50 if omitted)"),
          guaranteedGuests: z
            .number()
            .int()
            .positive()
            .optional()
            .describe("Confirmed final guaranteed guest count, if known"),
          currency: z
            .string()
            .optional()
            .describe("3-letter currency code: INR, USD, SGD, GBP, EUR, AED, or AUD (defaults to INR)"),
          depositPercent: z
            .number()
            .min(0)
            .max(100)
            .optional()
            .describe("Optional room deposit hold percentage (0, 25, or 50; defaults to 25)"),
          menuOptions: z
            .array(
              z.object({
                category: z.enum(["food", "beverage", "addon"]),
                name: z.string().min(1),
                description: z.string().default(""),
                pricePerGuest: z.number().min(0),
                selected: z.boolean().default(true),
                dietaryTags: z.array(z.string()).default([]),
              })
            )
            .optional()
            .describe("Selectable menu, beverage, and add-on packages"),
          dietaryEntries: z
            .array(
              z.object({
                guestName: z.string().optional(),
                restriction: z.string().min(1),
                severity: z.enum([
                  "allergy_severe",
                  "intolerance",
                  "preference",
                ]),
                count: z.number().int().min(1).default(1),
                notes: z.string().optional(),
              })
            )
            .optional()
            .describe("Allergies, intolerances, and dietary preferences"),
          timelineItems: z
            .array(
              z.object({
                time: z.string().describe("24h HH:MM time (e.g. 19:15)"),
                title: z.string().min(1),
                owner: z.enum(["kitchen", "banquet", "bar", "av", "vendor"]),
                details: z.string().default(""),
              })
            )
            .optional()
            .describe("Chronological run-of-show cues by department"),
          floorPlan: z
            .object({
              room: z
                .object({
                  w: z.number().min(4).max(60),
                  h: z.number().min(4).max(60),
                })
                .optional(),
              items: z.array(floorItemInputSchema),
            })
            .optional()
            .describe("Optional room layout in metres; omitted coordinates are auto-placed on a 0.5m grid"),
          clientNotes: z.string().optional(),
        }),
      },
      async (input) => {
        const defaultDate = new Date(Date.now() + 14 * 86400_000)
          .toISOString()
          .slice(0, 10);
        const created = await createEvent(
          {
            ...input,
            clientName: input.clientName?.trim() || "Client TBC",
            eventDate: input.eventDate?.trim() || defaultDate,
            roomName: input.roomName?.trim() || "Main Dining Room",
            expectedGuests: input.expectedGuests ?? 50,
            status: "awaiting_client",
          },
          "claude_mcp",
          "Claude (MCP)"
        );
        const totals = computeBeoTotals(created);
        const urls = buildEventUrls(baseUrl, created);

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  ok: true,
                  id: created.id,
                  beoNumber: created.beoNumber,
                  slug: created.slug,
                  version: created.version,
                  status: created.status,
                  eventName: created.eventName,
                  eventDate: created.eventDate,
                  currency: created.currency,
                  depositPercent: created.depositPercent,
                  depositStatus: created.depositStatus,
                  totals,
                  urls,
                  message: `Created ${created.beoNumber} (${created.eventName}) as v${created.version}. Share clientPortalUrl with the host and kitchenRunsheetUrl with chefs/vendors.`,
                },
                null,
                2
              ),
            },
          ],
        };
      }
    );

    // 2. Patch an existing BEO (headcount, allergies, menu, room/AV, or ripple-shift timeline)
    server.registerTool(
      "patch_event_beo",
      {
        title: "Patch Event BEO",
        description:
          "Updates an existing Banquet Event Order in TableSheet by event ID, slug, or BEO number (e.g. BEO-2026-104). Automatically increments the version number, flags modified dietary and timeline items for the kitchen, and logs a revision. Note: Claude cannot unilaterally set status to approved_locked — only a human client can approve.",
        inputSchema: z.object({
          identifier: z
            .string()
            .min(1)
            .describe("Event UUID, URL slug, or BEO number (e.g. BEO-2026-104)"),
          changeSummary: z
            .string()
            .optional()
            .describe("Short summary shown on the Kitchen Run-Sheet banner"),
          expectedGuests: z.number().int().positive().optional(),
          guaranteedGuests: z.number().int().positive().nullable().optional(),
          roomName: z.string().optional(),
          roomSetup: z.string().optional(),
          avNotes: z.string().optional(),
          startTime: z.string().optional(),
          endTime: z.string().optional(),
          currency: z.string().optional(),
          depositPercent: z.number().min(0).max(100).optional(),
          clientNotes: z.string().optional(),
          status: z
            .enum(["draft", "awaiting_client", "changes_requested"])
            .optional(),
          appendDietaryEntries: z
            .array(
              z.object({
                guestName: z.string().optional(),
                restriction: z.string().min(1),
                severity: z.enum([
                  "allergy_severe",
                  "intolerance",
                  "preference",
                ]),
                count: z.number().int().min(1).default(1),
                notes: z.string().optional(),
              })
            )
            .optional()
            .describe("Appends new allergy or dietary entries without erasing existing ones"),
          replaceDietaryEntries: z
            .array(
              z.object({
                id: z.string().optional(),
                guestName: z.string().optional(),
                restriction: z.string().min(1),
                severity: z.enum([
                  "allergy_severe",
                  "intolerance",
                  "preference",
                ]),
                count: z.number().int().min(1).default(1),
                notes: z.string().optional(),
              })
            )
            .optional(),
          appendTimelineItems: z
            .array(
              z.object({
                time: z.string().describe("24h HH:MM time"),
                title: z.string().min(1),
                owner: z.enum(["kitchen", "banquet", "bar", "av", "vendor"]),
                details: z.string().default(""),
              })
            )
            .optional(),
          replaceTimelineItems: z
            .array(
              z.object({
                id: z.string().optional(),
                time: z.string().describe("24h HH:MM time"),
                title: z.string().min(1),
                owner: z.enum(["kitchen", "banquet", "bar", "av", "vendor"]),
                details: z.string().default(""),
              })
            )
            .optional(),
          shiftTimelineMinutes: z
            .number()
            .int()
            .optional()
            .describe(
              "Shift timeline cues forward/backward by N minutes (e.g. 15 or -10). Combine with shiftAfterTime to ripple-shift only later cues."
            ),
          shiftAfterTime: z
            .string()
            .optional()
            .describe(
              "Only shift cues at or after this 24h HH:MM time (e.g. 19:00)"
            ),
          replaceMenuOptions: z
            .array(
              z.object({
                id: z.string().optional(),
                category: z.enum(["food", "beverage", "addon"]),
                name: z.string().min(1),
                description: z.string().default(""),
                pricePerGuest: z.number().min(0),
                selected: z.boolean().default(true),
                dietaryTags: z.array(z.string()).default([]),
              })
            )
            .optional(),
        }),
      },
      async (input) => {
        const current = await getEventByIdOrSlug(input.identifier);
        if (!current) {
          return {
            isError: true,
            content: [
              {
                type: "text" as const,
                text: `Event not found for identifier: ${input.identifier}`,
              },
            ],
          };
        }

        let nextDietary = current.dietaryEntries;
        if (input.replaceDietaryEntries) {
          nextDietary = input.replaceDietaryEntries.map((d) => ({
            ...d,
            id: d.id || makeId("diet"),
          }));
        } else if (input.appendDietaryEntries?.length) {
          nextDietary = [
            ...current.dietaryEntries,
            ...input.appendDietaryEntries.map((d) => ({
              ...d,
              id: makeId("diet"),
            })),
          ];
        }

        let nextTimeline = current.timelineItems;
        if (input.replaceTimelineItems) {
          nextTimeline = input.replaceTimelineItems.map((t) => ({
            ...t,
            id: t.id || makeId("tl"),
          }));
        } else if (input.appendTimelineItems?.length) {
          nextTimeline = [
            ...current.timelineItems,
            ...input.appendTimelineItems.map((t) => ({
              ...t,
              id: makeId("tl"),
            })),
          ];
        }

        if (input.shiftTimelineMinutes && input.shiftTimelineMinutes !== 0) {
          const cutoff = input.shiftAfterTime
            ? timeToMinutes(input.shiftAfterTime)
            : -1;
          nextTimeline = sortTimeline(
            nextTimeline.map((t) =>
              timeToMinutes(t.time) >= cutoff
                ? {
                    ...t,
                    time: shiftTimeString(t.time, input.shiftTimelineMinutes!),
                  }
                : t
            )
          );
        }

        const nextMenu = input.replaceMenuOptions
          ? input.replaceMenuOptions.map((m) => ({
              ...m,
              id: m.id || makeId("opt"),
            }))
          : current.menuOptions;

        const result = await updateEvent(
          current.id,
          {
            expectedGuests: input.expectedGuests,
            guaranteedGuests: input.guaranteedGuests,
            roomName: input.roomName,
            roomSetup: input.roomSetup,
            avNotes: input.avNotes,
            startTime: input.startTime,
            endTime: input.endTime,
            currency: input.currency,
            depositPercent: input.depositPercent,
            clientNotes: input.clientNotes,
            status: input.status,
            dietaryEntries: nextDietary,
            timelineItems: nextTimeline,
            menuOptions: nextMenu,
          },
          "claude_mcp",
          "Claude (MCP)",
          input.changeSummary
        );

        if (!result) {
          return {
            isError: true,
            content: [
              { type: "text" as const, text: "Failed to update event." },
            ],
          };
        }

        const totals = computeBeoTotals(result.event);
        const urls = buildEventUrls(baseUrl, result.event);

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  ok: true,
                  id: result.event.id,
                  beoNumber: result.event.beoNumber,
                  version: result.event.version,
                  status: result.event.status,
                  currency: result.event.currency,
                  depositStatus: result.event.depositStatus,
                  changedFields: result.revision.changedFields,
                  summary: result.revision.summary,
                  totals,
                  urls,
                },
                null,
                2
              ),
            },
          ],
        };
      }
    );

    // 3. List all BEOs
    server.registerTool(
      "list_event_beos",
      {
        title: "List Event BEOs",
        description:
          "Lists all Banquet Event Orders in TableSheet with status, version, guest count, severe allergy count, estimated F&B total, and live portal URLs.",
        inputSchema: z.object({
          statusFilter: z
            .enum([
              "all",
              "draft",
              "awaiting_client",
              "changes_requested",
              "approved_locked",
            ])
            .optional(),
        }),
      },
      async ({ statusFilter }) => {
        const events = await listEvents();
        const filtered =
          statusFilter && statusFilter !== "all"
            ? events.filter((e) => e.status === statusFilter)
            : events;

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  count: filtered.length,
                  events: filtered.map((e) => ({
                    id: e.id,
                    beoNumber: e.beoNumber,
                    slug: e.slug,
                    eventName: e.eventName,
                    clientName: e.clientName,
                    eventDate: e.eventDate,
                    roomName: e.roomName,
                    status: e.status,
                    version: e.version,
                    currency: e.currency,
                    depositPercent: e.depositPercent,
                    depositStatus: e.depositStatus,
                    lastChangeSummary: e.lastChangeSummary,
                    totals: computeBeoTotals(e),
                    urls: buildEventUrls(baseUrl, e),
                  })),
                },
                null,
                2
              ),
            },
          ],
        };
      }
    );

    // 4. Get full BEO details & client selections
    server.registerTool(
      "get_event_beo",
      {
        title: "Get Event BEO",
        description:
          "Retrieves full details for a single Banquet Event Order including client menu selections, guaranteed headcount, severe allergies, client notes, approval status, and live links.",
        inputSchema: z.object({
          identifier: z
            .string()
            .min(1)
            .describe("Event UUID, URL slug, or BEO number"),
        }),
      },
      async ({ identifier }) => {
        const event = await getEventByIdOrSlug(identifier);
        if (!event) {
          return {
            isError: true,
            content: [
              {
                type: "text" as const,
                text: `No BEO found matching: ${identifier}`,
              },
            ],
          };
        }
        const revisions = await getEventRevisions(event.id);
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  event,
                  totals: computeBeoTotals(event),
                  layout: computeLayoutTotals(
                    event.floorPlan,
                    computeBeoTotals(event).headcount,
                    event.currency
                  ),
                  urls: buildEventUrls(baseUrl, event),
                  recentRevisions: revisions.slice(0, 5),
                },
                null,
                2
              ),
            },
          ],
        };
      }
    );

    // 5. Get kitchen changes & severe allergy briefing
    server.registerTool(
      "get_kitchen_changes",
      {
        title: "Get Kitchen Changes & Allergy Alert",
        description:
          "Returns the latest version status, flagged changes in the newest revision, full severe-allergy roster, and recent change history for kitchen briefing.",
        inputSchema: z.object({
          identifier: z
            .string()
            .min(1)
            .describe("Event UUID, URL slug, or BEO number"),
        }),
      },
      async ({ identifier }) => {
        const event = await getEventByIdOrSlug(identifier);
        if (!event) {
          return {
            isError: true,
            content: [
              {
                type: "text" as const,
                text: `No BEO found matching: ${identifier}`,
              },
            ],
          };
        }
        const revisions = await getEventRevisions(event.id);
        const totals = computeBeoTotals(event);
        const severeAllergies = event.dietaryEntries.filter(
          (d) => d.severity === "allergy_severe"
        );
        const updatedTimelineCues = event.timelineItems.filter(
          (t) => t.changedInVersion === event.version
        );
        const updatedDietary = event.dietaryEntries.filter(
          (d) => d.changedInVersion === event.version
        );

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  beoNumber: event.beoNumber,
                  eventName: event.eventName,
                  version: event.version,
                  status: event.status,
                  currency: event.currency,
                  depositPercent: event.depositPercent,
                  depositStatus: event.depositStatus,
                  depositAmount: totals.depositAmount,
                  depositReference: event.depositReference,
                  approvedBy: event.approvedBy,
                  approvedAt: event.approvedAt,
                  headcount: totals.headcount,
                  lastChangeSummary: event.lastChangeSummary,
                  severeAllergyCount: totals.severeAllergyCount,
                  severeAllergies,
                  updatedInCurrentVersion: {
                    timelineCues: updatedTimelineCues,
                    dietaryEntries: updatedDietary,
                  },
                  recentRevisions: revisions.slice(0, 6),
                  layout: computeLayoutTotals(
                    event.floorPlan,
                    totals.headcount,
                    event.currency
                  ),
                  kitchenRunsheetUrl: buildEventUrls(baseUrl, event)
                    .kitchenRunsheetUrl,
                },
                null,
                2
              ),
            },
          ],
        };
      }
    );

    // 6. Set or append room floor plan (auto-reprices rentals, checks capacity & flags allergy tables)
    server.registerTool(
      "set_floor_plan",
      {
        title: "Set Room Floor Plan",
        description:
          "Creates or replaces the room layout for a BEO. Coordinates are optional; omitted positions are auto-placed on a 0.5 m grid. Returns seats, capacity shortfall, priced rental lines, updated estimated total, and overlap/out-of-bounds warnings.",
        inputSchema: z.object({
          identifier: z
            .string()
            .min(1)
            .describe("Event UUID, URL slug, or BEO number (e.g. BEO-2026-104)"),
          room: z
            .object({
              w: z.number().min(4).max(60),
              h: z.number().min(4).max(60),
            })
            .optional()
            .describe("Room width and height in metres"),
          items: z
            .array(floorItemInputSchema)
            .describe("Tables, stage, bar, buffet, dance floor, and AV booth to place"),
          mode: z
            .enum(["replace", "append"])
            .optional()
            .describe("Whether to replace the current layout or append to it (default: replace)"),
          changeSummary: z
            .string()
            .optional()
            .describe("Short summary shown on the Kitchen Run-Sheet banner"),
        }),
      },
      async (input) => {
        const current = await getEventByIdOrSlug(input.identifier);
        if (!current) {
          return {
            isError: true,
            content: [
              {
                type: "text" as const,
                text: `Event not found for identifier: ${input.identifier}`,
              },
            ],
          };
        }

        const room = input.room || current.floorPlan.room;
        const rawItems =
          input.mode === "append"
            ? [...current.floorPlan.items, ...input.items]
            : input.items;
        const nextPlan = normalizeFloorPlan({ version: 1, room, items: rawItems });

        const summary =
          input.changeSummary?.trim() ||
          `${input.mode === "append" ? "Appended" : "Updated"} room floor plan (${nextPlan.items.length} items, ${nextPlan.room.w}m × ${nextPlan.room.h}m).`;

        const result = await updateEvent(
          current.id,
          { floorPlan: nextPlan },
          "claude_mcp",
          "Claude (MCP)",
          summary
        );

        if (!result) {
          return {
            isError: true,
            content: [
              { type: "text" as const, text: "Failed to save floor plan." },
            ],
          };
        }

        const totals = computeBeoTotals(result.event);
        const layout = computeLayoutTotals(
          result.event.floorPlan,
          totals.headcount,
          result.event.currency
        );
        const urls = buildEventUrls(baseUrl, result.event);

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  ok: true,
                  id: result.event.id,
                  beoNumber: result.event.beoNumber,
                  version: result.event.version,
                  status: result.event.status,
                  room: result.event.floorPlan.room,
                  itemCount: result.event.floorPlan.items.length,
                  items: result.event.floorPlan.items,
                  layout,
                  totals,
                  urls,
                },
                null,
                2
              ),
            },
          ],
        };
      }
    );
    },
    {
      serverInfo: {
        name: "TableSheet",
        version: "1.0.0",
      },
      telemetry: false,
    }
  );
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(req: Request) {
  const handler = buildHandler(buildBaseUrl(req));
  const res = await handler(req);
  return withCors(res);
}

export async function POST(req: Request) {
  const handler = buildHandler(buildBaseUrl(req));
  const res = await handler(req);
  return withCors(res);
}

export async function DELETE(req: Request) {
  const handler = buildHandler(buildBaseUrl(req));
  const res = await handler(req);
  return withCors(res);
}
