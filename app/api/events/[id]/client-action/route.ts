import { NextResponse } from "next/server";
import { z } from "zod";
import { applyClientAction, getEventRevisions } from "@/lib/store";
import { computeBeoTotals } from "@/lib/beo-logic";

export const dynamic = "force-dynamic";

const dietarySchema = z.object({
  id: z.string(),
  guestName: z.string().optional(),
  restriction: z.string().min(1),
  severity: z.enum(["allergy_severe", "intolerance", "preference"]),
  count: z.number().int().min(1),
  notes: z.string().optional(),
  changedInVersion: z.number().optional(),
});

const clientActionSchema = z.object({
  action: z.enum(["approve", "request_changes", "save_selections"]),
  signerName: z.string().min(1, "Please enter your name"),
  guaranteedGuests: z.number().int().min(1).nullable().optional(),
  selectedMenuIds: z.array(z.string()).optional(),
  dietaryEntries: z.array(dietarySchema).optional(),
  clientNotes: z.string().optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = clientActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid client action", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const result = await applyClientAction(id, parsed.data);
    if (!result) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }
    const revisions = await getEventRevisions(result.event.id);
    return NextResponse.json({
      event: result.event,
      revision: result.revision,
      revisions,
      totals: computeBeoTotals(result.event),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save client response" },
      { status: 500 }
    );
  }
}
