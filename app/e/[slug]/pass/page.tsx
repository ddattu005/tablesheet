import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ChefHat,
  ExternalLink,
  ShieldCheck,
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
    <div className="min-h-dvh bg-[#ECE8E0] px-4 py-8 sm:py-12">
      <div className="animate-fade-up mx-auto w-full max-w-md overflow-hidden rounded-[24px] border border-black/[0.1] bg-white shadow-xl">
        {/* Card Top — Matte Dark Hospitality Pass Header with Editorial Venue Texture */}
        <div className="relative overflow-hidden bg-[#111110] px-6 pt-6 pb-7 text-white">
          <img
            src="/images/conservatory-hero.jpg"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#111110]/70 via-[#111110]/85 to-[#111110]"
          />

          <div className="relative z-10">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.1] text-stone-100 ring-1 ring-white/[0.16]">
                  <UtensilsCrossed className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-display text-sm font-medium leading-tight">
                    {event.venueName}
                  </p>
                  <p className="font-mono text-[10px] tracking-wider text-stone-300">
                    {event.beoNumber}
                  </p>
                </div>
              </div>

              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.16] bg-[#111110]/70 px-2.5 py-1 font-mono text-[10px] font-semibold tracking-wider text-emerald-300 backdrop-blur-[2px]">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                LIVE PASS
              </span>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              <StatusBadge status={event.status} compact dark />
              {isDepositHeld && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-200">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Deposit held
                </span>
              )}
            </div>

            <h1 className="mt-4 font-display text-3xl leading-[1.08] font-medium tracking-[-0.02em] text-white sm:text-[34px]">
              {event.eventName}
            </h1>

            {/* Customized Pass Holder Strip */}
            <div className="mt-5 rounded-lg border border-white/[0.14] bg-[#111110]/55 px-4 py-3 backdrop-blur-[2px]">
              <div className="mb-2 h-0.5 w-10 rounded-full bg-[#C26D2D]" />
              <p className="text-[11px] font-medium text-stone-300">
                Event Pass issued for
              </p>
              <p className="mt-0.5 text-base font-semibold text-white">
                {passHolderName}
              </p>
            </div>
          </div>
        </div>

        {/* Perforated Ticket Divider */}
        <div className="relative flex items-center bg-[#FAF8F4]">
          <span className="absolute -left-3 h-6 w-6 rounded-full border border-black/[0.08] bg-[#ECE8E0]" />
          <div className="w-full border-t border-dashed border-black/[0.18]" />
          <span className="absolute -right-3 h-6 w-6 rounded-full border border-black/[0.08] bg-[#ECE8E0]" />
        </div>

        {/* Card Body — Flighty-Grade Scannable Numbers */}
        <div className="space-y-5 bg-[#FAF8F4] px-6 py-6">
          <div className="grid grid-cols-2 divide-x divide-black/[0.07] border-b border-black/[0.08] pb-5">
            <div className="pr-4">
              <p className="text-[11px] text-stone-500">Covers</p>
              <p className="mt-1 text-3xl font-semibold tracking-tight text-[#141413] tabular-nums">
                {totals.headcount}
              </p>
              <p className="text-[11px] text-stone-500">
                {event.guaranteedGuests ? "Guaranteed final" : "Expected count"}
              </p>
            </div>
            <div className="pl-5">
              <p className="text-[11px] text-stone-500">Starts</p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-[#141413] tabular-nums sm:text-[26px]">
                {formatTime12h(event.startTime)}
              </p>
              <p className="text-[11px] text-stone-500 tabular-nums">
                until {formatTime12h(event.endTime)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-[11px] text-stone-500">Date</p>
              <p className="mt-0.5 font-medium text-[#141413]">
                {formatDisplayDate(event.eventDate)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-stone-500">Space</p>
              <p className="mt-0.5 font-medium text-[#141413]">
                {event.roomName}
              </p>
            </div>
          </div>

          {event.floorPlan.items.length > 0 && (
            <div className="flex items-center justify-between border-y border-black/[0.08] py-3 text-xs">
              <span className="font-medium text-stone-600">Room layout</span>
              <span className="font-mono text-[11px] text-[#141413] tabular-nums">
                {layout.tableCount} tables · {layout.seats} seats ·{" "}
                {event.floorPlan.room.w}m × {event.floorPlan.room.h}m
              </span>
            </div>
          )}

          {/* Severe Allergy Alert Strip */}
          {severeAllergies.length > 0 && (
            <div className="rounded-lg border border-[#B91C1C]/30 bg-[#B91C1C]/[0.06] p-4">
              <div className="flex items-center gap-2 text-[#B91C1C]">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <p className="text-xs font-semibold">
                  Severe allergy alert ({totals.severeAllergyCount})
                </p>
              </div>
              <ul className="mt-2.5 space-y-1.5 text-xs">
                {severeAllergies.map((a) => (
                  <li
                    key={a.id}
                    className="rounded-md border border-[#B91C1C]/20 bg-white px-3 py-2 font-medium text-[#B91C1C]"
                  >
                    <span className="font-bold tabular-nums">{a.count}×</span>{" "}
                    {a.restriction}
                    {a.guestName ? ` — ${a.guestName}` : ""}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Quiet Latest Update Strip */}
          <div className="border-l-2 border-amber-500 bg-amber-500/[0.06] px-3.5 py-2.5 text-xs leading-relaxed text-stone-800">
            <strong className="font-semibold text-[#141413]">
              Latest update:
            </strong>{" "}
            {event.lastChangeSummary}
          </div>

          {/* 44px+ Mobile Action Buttons */}
          <div className="space-y-2.5 pt-1">
            <Link
              href={`/e/${event.slug}/runsheet`}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#111110] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-stone-800"
            >
              <ChefHat className="h-4 w-4" />
              Open full kitchen run-sheet
            </Link>
            <Link
              href={`/e/${event.slug}`}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-black/[0.1] bg-white px-4 py-2.5 text-sm font-medium text-[#141413] transition hover:bg-stone-50"
            >
              <ExternalLink className="h-4 w-4" />
              Open client selection portal
            </Link>
          </div>

          <p className="pt-1 text-center text-[11px] text-stone-400">
            TableSheet Live Pass · Always synced, never stale
          </p>
        </div>
      </div>
    </div>
  );
}
