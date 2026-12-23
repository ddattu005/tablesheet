import { NextResponse } from "next/server";
import { getStorageMode, listEvents } from "@/lib/store";
import { buildBaseUrl } from "@/lib/beo-logic";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const events = await listEvents();
    const baseUrl = buildBaseUrl(req);
    return NextResponse.json({
      ok: true,
      service: "TableSheet",
      storageMode: getStorageMode(),
      eventCount: events.length,
      mcpEndpoint: `${baseUrl}/api/mcp`,
      zeroAiInside: true,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Health check failed" },
      { status: 500 }
    );
  }
}
