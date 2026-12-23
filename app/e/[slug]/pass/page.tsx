import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  Calendar,
  ChefHat,
  Clock,
  ExternalLink,
  MapPin,
  ShieldCheck,
  Sparkles,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { getEventByIdOrSlug } from "@/lib/store";
import {
  computeBeoTotals,
  formatDisplayDate,
  formatTime12h,
} from "@/lib/beo-logic";
import { computeLayoutTotals } from "@/lib/floorplan";
import { StatusBadge } from "@/components/StatusBadge";

export const dynamic = "force-dynamic";

export default async function LiveEventPassPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ for?: string }>;
}) {
  const { slug } = await params;
  const { for: forParam } = await searchParams;

  const event = await getEventByIdOrSlug(slug);
  if (!event) notFound();

  const totals = computeBeoTotals(event);
  const layout = computeLayoutTotals(
    event.floorPlan,
    totals.headcount,
    event.currency
  );
  const severeAllergies = event.dietaryEntries.filter(
    (d) => d.severity === "allergy_severe"
  );
  const isDepositHeld =
    event.depositStatus === "held_stripe" ||
    event.depositStatus === "held_demo";

  const passHolderName = forParam?.trim()
    ? forParam.trim()
    : `${event.clientName}${event.clientCompany ? ` · ${event.clientCompany}` : ""}`;

  return (
    <div className="min-h-screen bg-[#ECEAE4] px-4 py-8 sm:py-12">
      <div className="mx-auto w-full max-w-md overflow-hidden rounded-3xl border border-stone-300/80 bg-white shadow-2xl">
        {/* Card Top — Luxury Dark Hospitality Pass Header */}
        <div className="relative overflow-hidden bg-[#141413] px-6 pt-6 pb-7 text-white">
          <div
            className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full opacity-25 blur-3xl"
            style={{ background: "#1B4D3E" }}
          />

          <div className="relative flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-emerald-300 ring-1 ring-white/15">
                <UtensilsCrossed className="h-4 w-4" />
              </div>
              <div>
                <p className="font-display text-sm font-medium leading-tight">
                  {event.venueName}
                </p>
                <p className="font-mono text-[10px] tracking-wider text-stone-400">
                  {event.beoNumber}
                </p>
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1 font-mono text-[11px] font-semibold text-emerald-200">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
              LIVE · v{event.version}
            </span>
          </div>

          <div className="relative mt-5 flex flex-wrap items-center gap-2">
            <StatusBadge status={event.status} compact dark />
            {isDepositHeld && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/20 px-2.5 py-0.5 text-xs font-medium text-emerald-200">
                <ShieldCheck className="h-3.5 w-3.5" />
                Deposit Held
              </span>
            )}
          </div>

          <h1 className="relative mt-4 font-display text-3xl leading-tight font-medium tracking-tight text-white">
            {event.eventName}
          </h1>

          {/* Customized Pass Holder Strip */}
          <div className="relative mt-5 rounded-2xl border border-white/15 bg-white/[0.07] px-4 py-3 backdrop-blur-xs">
            <p className="text-[10px] font-semibold tracking-[0.18em] text-emerald-300 uppercase">
              Event Pass · Issued For
            </p>
            <p className="mt-1 text-base font-semibold text-white">
              {passHolderName}
            </p>
          </div>
        </div>

        {/* Perforated Ticket Divider */}
        <div className="relative flex items-center bg-[#FAF9F7]">
          <span className="absolute -left-3 h-6 w-6 rounded-full border border-stone-300/80 bg-[#ECEAE4]" />
          <div className="w-full border-t-2 border-dashed border-stone-300" />
          <span className="absolute -right-3 h-6 w-6 rounded-full border border-stone-300/80 bg-[#ECEAE4]" />
        </div>

        {/* Card Body — Warm Ivory Ticket Details */}
        <div className="space-y-5 bg-[#FAF9F7] px-6 py-6">
          {/* 2x2 Metadata Grid */}
          <div className="grid grid-cols-2 gap-4 rounded-2xl border border-[#E7E5E4] bg-white p-4">
            <div>
              <p className="flex items-center gap-1 text-[10px] font-semibold tracking-wider text-stone-400 uppercase">
                <Calendar className="h-3 w-3 text-[#1B4D3E]" />
                Date
              </p>
              <p className="mt-1 text-xs font-semibold text-[#141413]">
                {formatDisplayDate(event.eventDate)}
              </p>
            </div>
            <div>
              <p className="flex items-center gap-1 text-[10px] font-semibold tracking-wider text-stone-400 uppercase">
                <Clock className="h-3 w-3 text-[#1B4D3E]" />
                Time
              </p>
              <p className="mt-1 text-xs font-semibold text-[#141413] tabular-nums">
                {formatTime12h(event.startTime)} – {formatTime12h(event.endTime)}
              </p>
            </div>
            <div>
              <p className="flex items-center gap-1 text-[10px] font-semibold tracking-wider text-stone-400 uppercase">
                <MapPin className="h-3 w-3 text-[#1B4D3E]" />
                Space
              </p>
              <p className="mt-1 text-xs font-semibold text-[#141413]">
                {event.roomName}
              </p>
            </div>
            <div>
              <p className="flex items-center gap-1 text-[10px] font-semibold tracking-wider text-stone-400 uppercase">
                <Users className="h-3 w-3 text-[#1B4D3E]" />
                Covers
              </p>
              <p className="mt-1 text-xs font-semibold text-[#141413] tabular-nums">
                {totals.headcount}{" "}
                <span className="font-normal text-stone-500">
                  {event.guaranteedGuests ? "Guaranteed" : "Expected"}
                </span>
              </p>
            </div>
          </div>

          {/* Room & Setup Snapshot */}
          {event.floorPlan.items.length > 0 && (
            <div className="flex items-center justify-between rounded-xl border border-[#E7E5E4] bg-white px-4 py-3 text-xs">
              <span className="font-semibold text-[#141413]">Room Layout</span>
              <span className="font-mono text-[11px] text-stone-600 tabular-nums">
                {layout.tableCount} tables · {layout.seats} seats ·{" "}
                {event.floorPlan.room.w}m × {event.floorPlan.room.h}m
              </span>
            </div>
          )}

          {/* Severe Allergy Alert Strip */}
          {severeAllergies.length > 0 && (
            <div className="rounded-2xl border-2 border-[#B91C1C] bg-[#B91C1C]/[0.06] p-4">
              <div className="flex items-center gap-2 text-[#B91C1C]">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <p className="text-[11px] font-bold tracking-wider uppercase">
                  Severe Allergy Alert ({totals.severeAllergyCount})
                </p>
              </div>
              <ul className="mt-2.5 space-y-1.5 text-xs">
                {severeAllergies.map((a) => (
                  <li
                    key={a.id}
                    className="rounded-lg border border-[#B91C1C]/25 bg-white px-3 py-2 font-medium text-[#B91C1C]"
                  >
                    <span className="font-bold tabular-nums">{a.count}×</span>{" "}
                    {a.restriction}
                    {a.guestName ? ` — ${a.guestName}` : ""}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Latest Live Update */}
          <div className="flex items-start gap-2 rounded-xl border border-amber-300/70 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
            <span>
              <strong>Latest (v{event.version}):</strong>{" "}
              {event.lastChangeSummary}
            </span>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2.5 pt-1">
            <Link
              href={`/e/${event.slug}/runsheet`}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#141413] px-4 py-3 text-sm font-medium text-white shadow-xs transition hover:bg-stone-800"
            >
              <ChefHat className="h-4 w-4" />
              Open Full Kitchen Run-Sheet
            </Link>
            <Link
              href={`/e/${event.slug}`}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#E7E5E4] bg-white px-4 py-3 text-sm font-medium text-[#141413] transition hover:bg-stone-50"
            >
              <ExternalLink className="h-4 w-4" />
              Open Client Selection Portal
            </Link>
          </div>

          <p className="pt-1 text-center text-[10px] font-medium tracking-wider text-stone-400 uppercase">
            TableSheet Live Pass · Always synced — never stale
          </p>
        </div>
      </div>
    </div>
  );
}
