# TableSheet

**Live Banquet Event Orders (BEOs), Client Selection Portals & Kitchen Run-Sheets — powered by your existing Claude account via Remote MCP, with ZERO AI inside the app.**

## Architecture

- **Claude (Customer's Plan):** Reads messy client email threads, menu PDFs, and tasting notes, then pushes structured BEO updates via remote Streamable HTTP MCP (`/api/mcp`).
- **TableSheet App (Zero AI Inside):** Persists structured events in Supabase Postgres (with automatic local JSON fallback for zero-config local dev), calculates F&B totals automatically, serves a human **Event Editor**, hosts a zero-login **Client Selection & Lock Portal** (`/e/[slug]`), and publishes a live **Kitchen & Vendor Run-Sheet** (`/e/[slug]/runsheet`) with crimson severe-allergy alerts and amber version-diff highlights.

No OpenAI, Anthropic, Gemini, or other AI SDKs or API keys exist anywhere in this codebase.

## Exposed Remote MCP Tools (`/api/mcp`)

| Tool | Purpose |
|---|---|
| `create_event_beo` | Creates a new BEO (with optional room floor plan) and returns Editor, Client Portal, and Kitchen Run-Sheet URLs |
| `patch_event_beo` | Updates headcount, allergies, menu, room/AV, or ripple-shifts timeline cues (bumps version) |
| `set_floor_plan` | Creates or replaces the room layout; auto-places items, reprices rentals, checks capacity & flags allergy tables |
| `list_event_beos` | Lists upcoming events, statuses, guest counts, and severe allergy alerts |
| `get_event_beo` | Reads full BEO details, layout summary, client selections, notes, and approval status |
| `get_kitchen_changes` | Returns latest version changes, flagged allergy tables, and severe-allergy briefing for the kitchen |

*Guardrail: Claude can never set `status = "approved_locked"` — only a human client clicking **Approve & Lock Final BEO** in the portal can sign off.*

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. Without Supabase env vars, TableSheet automatically persists to `data/tablesheet-db.json` seeded with 2 realistic demo events.

## Deploying to Vercel + Supabase

1. Run [`supabase/schema.sql`](./supabase/schema.sql) once in the Supabase SQL Editor.
2. Push this folder to GitHub and import into **Vercel**.
3. Set environment variables in Vercel (see `.env.example`):
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
4. Deploy and copy your live MCP URL: `https://<your-vercel-app>.vercel.app/api/mcp`.

## Connecting to Claude (`claude.ai`)

1. Open **claude.ai → Settings → Connectors**.
2. Click **Add custom connector**, name it **TableSheet**, and paste `https://<your-vercel-app>.vercel.app/api/mcp`.
3. Enable the **TableSheet** connector in a new chat and paste a messy event inquiry email thread!
