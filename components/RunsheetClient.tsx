"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  ChefHat,
  Clock,
  MapPin,
  Printer,
  Users,
  CheckCircle2,
  Sparkles,
  ShieldCheck,
} from "lucide-react";
import type { BeoEvent, TimelineOwner } from "@/lib/types";
import {
  computeBeoTotals,
  formatDisplayDate,
  formatTime12h,
} from "@/lib/beo-logic";
import { OwnerPill, SeverityBadge, StatusBadge } from "./StatusBadge";
import { LiveQrCard } from "./LiveQrCard";
import { FloorPlanSvg } from "./FloorPlanSvg";
import { computeLayoutTotals } from "@/lib/floorplan";

const DEPT_FILTERS: Array<{ value: "all" | TimelineOwner; label: string }> = [
  { value: "all", label: "All Teams" },
  { value: "kitchen", label: "Kitchen" },
  { value: "banquet", label: "Banquet" },
  { value: "bar", label: "Bar" },
  { value: "av", label: "AV" },
  { value: "vendor", label: "Vendors" },
];

export function RunsheetClient({ event }: { event: BeoEvent }) {
  const [dept, setDept] = useState<"all" | TimelineOwner>("all");
  const totals = useMemo(() => computeBeoTotals(event), [event]);
  const layout = useMemo(
    () => computeLayoutTotals(event.floorPlan, totals.headcount, event.currency),
    [event.floorPlan, totals.headcount, event.currency]
  );

  const severeAllergies = event.dietaryEntries.filter(
    (d) => d.severity === "allergy_severe"
  );
  const otherDietary = event.dietaryEntries.filter(
    (d) => d.severity !== "allergy_severe"
  );
  const selectedMenus = event.menuOptions.filter((m) => m.selected);
  const visibleTimeline =
    dept === "all"
      ? event.timelineItems
      : event.timelineItems.filter((t) => t.owner === dept);

  const latestChangeCount =
    event.timelineItems.filter((t) => t.changedInVersion === event.version)
      .length +
    event.dietaryEntries.filter((d) => d.changedInVersion === event.version)
      .length;

  return (
    <div className="min-h-screen bg-[#FAF9F7]">
      {/* High-Contrast Dark Operations Header */}
      <header className="bg-[#141413] text-white">
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
          <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-2">
            <Link
              href={`/events/${event.id}`}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-300 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Event Editor
            </Link>
            <div className="flex items-center gap-2">
              <Link
                href={`/e/${event.slug}/pass`}
                className="rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25"
              >
                Live Pass
              </Link>
              <Link
                href={`/e/${event.slug}`}
                className="rounded-lg border border-stone-700 px-3 py-1.5 text-xs font-medium text-stone-200 hover:bg-stone-800"
              >
                Client Portal
              </Link>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-[#141413] hover:bg-stone-100"
              >
                <Printer className="h-3.5 w-3.5" />
                Print Sheet
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded bg-white/15 px-2 py-0.5 font-mono text-xs font-semibold text-white">
                  <ChefHat className="h-3.5 w-3.5" />
                  KITCHEN &amp; FLOOR RUN-SHEET
                </span>
                <span className="font-mono text-xs text-stone-300">
                  {event.beoNumber}
                </span>
                <span className="rounded border border-amber-400/50 bg-amber-500/20 px-2 py-0.5 font-mono text-xs font-semibold text-amber-200">
                  VERSION {event.version}
                </span>
                <StatusBadge status={event.status} compact dark />
                {(event.depositStatus === "held_stripe" ||
                  event.depositStatus === "held_demo") && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/20 px-2 py-0.5 text-[11px] font-medium text-emerald-200">
                    <ShieldCheck className="h-3 w-3" />
                    Deposit Held
                  </span>
                )}
              </div>
              <h1 className="mt-2 font-display text-3xl font-medium tracking-tight sm:text-4xl">
                {event.eventName}
              </h1>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-stone-300">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-stone-400" />
                  {formatDisplayDate(event.eventDate)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-stone-400" />
                  {formatTime12h(event.startTime)} – {formatTime12h(event.endTime)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-stone-400" />
                  {event.roomName}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-stretch gap-3 sm:flex-nowrap">
              <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-white/15 bg-white/5 px-5 py-3 md:items-end">
                <span className="text-[10px] font-semibold tracking-wider text-stone-400 uppercase">
                  Total Covers
                </span>
                <span className="mt-1 inline-flex items-center gap-2 font-display text-4xl font-medium tabular-nums">
                  <Users className="h-6 w-6 text-emerald-400" />
                  {totals.headcount}
                </span>
                <span className="text-[11px] text-stone-400">
                  {event.guaranteedGuests ? "Guaranteed Final" : "Expected Count"}
                </span>
              </div>

              <LiveQrCard
                path={`/e/${event.slug}/pass`}
                title="Live Event Pass QR"
                subtitle={`Scan on phone for customized live v${event.version} pass`}
                size={96}
                dark
                filename={`${event.beoNumber}-live-pass-qr.png`}
              />
            </div>
          </div>

          {/* Latest Change Banner */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-400/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-100">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 shrink-0 text-amber-300" />
              <span>
                <strong className="text-white">Latest update (v{event.version}):</strong>{" "}
                {event.lastChangeSummary}
              </span>
            </div>
            <span
              suppressHydrationWarning
              className="font-mono text-[11px] text-amber-200"
            >
              {new Date(event.updatedAt).toLocaleString("en-US", {
                month: "short",
                day: "numeric",
                hour: "numeric",
                minute: "2-digit",
              })}
              {latestChangeCount > 0 ? ` · ${latestChangeCount} highlighted` : ""}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        {/* SEVERE ALLERGY CALLOUT — Impossible to miss */}
        {severeAllergies.length > 0 && (
          <section className="print-break-inside-avoid rounded-2xl border-2 border-[#B91C1C] bg-[#B91C1C]/[0.06] p-5 sm:p-6">
            <div className="flex items-center gap-2.5 text-[#B91C1C]">
              <AlertTriangle className="h-6 w-6 shrink-0" />
              <div>
                <h2 className="text-sm font-bold tracking-wider uppercase">
                  Severe Allergy Alert — {totals.severeAllergyCount} Total{" "}
                  {totals.severeAllergyCount === 1 ? "Guest" : "Guests"}
                </h2>
                <p className="text-xs text-[#B91C1C]/85">
                  Strict cross-contact separation required. Run allergy plates first with chef sign-off.
                </p>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {severeAllergies.map((a) => (
                <div
                  key={a.id}
                  className="rounded-xl border border-[#B91C1C]/30 bg-white p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-bold text-[#B91C1C]">
                      {a.count}× {a.restriction}
                    </p>
                    {a.changedInVersion === event.version && (
                      <span className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 uppercase">
                        Updated v{event.version}
                      </span>
                    )}
                  </div>
                  {a.guestName && (
                    <p className="mt-1 text-xs font-semibold text-[#141413]">
                      {a.guestName}
                    </p>
                  )}
                  {a.notes && (
                    <p className="mt-1 text-xs text-stone-700">{a.notes}</p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Room Layout & Allergy Tables */}
        {event.floorPlan.items.length > 0 && (
          <section className="print-break-inside-avoid rounded-2xl border border-[#E7E5E4] bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl font-medium text-[#141413]">
                  Room Layout &amp; Allergy Tables
                </h2>
                <p className="mt-0.5 text-xs text-stone-500">
                  {event.floorPlan.room.w} m × {event.floorPlan.room.h} m ·{" "}
                  {layout.seats} seats across {layout.tableCount} tables ·{" "}
                  {layout.chairs} chairs · {layout.linens} linens
                </p>
              </div>
              {layout.capacityShortfall > 0 && (
                <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900">
                  Short {layout.capacityShortfall} seats
                </span>
              )}
            </div>

            <div className="mt-4">
              <FloorPlanSvg plan={event.floorPlan} highlightNotes />
            </div>

            {layout.flaggedTables.length > 0 && (
              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {layout.flaggedTables.map((f) => (
                  <div
                    key={f.id}
                    className="flex items-start gap-2 rounded-lg border border-[#B91C1C]/30 bg-[#B91C1C]/[0.05] px-3 py-2 text-xs"
                  >
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#B91C1C] text-[10px] font-bold text-white">
                      !
                    </span>
                    <div>
                      <span className="font-semibold text-[#B91C1C]">
                        {f.label}:
                      </span>{" "}
                      <span className="text-stone-800">{f.note}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Other Dietary Needs */}
        {otherDietary.length > 0 && (
          <section className="print-break-inside-avoid rounded-2xl border border-[#E7E5E4] bg-white p-5">
            <h2 className="text-xs font-semibold tracking-wider text-stone-500 uppercase">
              Additional Dietary Counts ({totals.intoleranceCount + totals.preferenceCount} covers)
            </h2>
            <div className="mt-3 divide-y divide-[#E7E5E4]">
              {otherDietary.map((d) => (
                <div
                  key={d.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[#141413] tabular-nums">
                        {d.count}× {d.restriction}
                      </span>
                      <SeverityBadge severity={d.severity} />
                      {d.changedInVersion === event.version && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 uppercase">
                          Updated v{event.version}
                        </span>
                      )}
                    </div>
                    {d.notes && (
                      <p className="mt-0.5 text-xs text-stone-600">{d.notes}</p>
                    )}
                  </div>
                  {d.guestName && (
                    <span className="text-xs text-stone-500">{d.guestName}</span>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Timed Run-of-Show */}
        <section className="rounded-2xl border border-[#E7E5E4] bg-white p-5 sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-display text-2xl font-medium text-[#141413]">
              Execution Timeline
            </h2>
            <div className="no-print flex flex-wrap gap-1.5">
              {DEPT_FILTERS.map((f) => (
                <button
                  key={f.value}
                  onClick={() => setDept(f.value)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                    dept === f.value
                      ? "border-[#141413] bg-[#141413] text-white"
                      : "border-[#E7E5E4] bg-white text-stone-600 hover:bg-stone-50"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 space-y-2.5">
            {visibleTimeline.length === 0 ? (
              <p className="rounded-lg border border-dashed border-[#E7E5E4] p-6 text-center text-xs text-stone-500">
                No cues assigned to this department.
              </p>
            ) : (
              visibleTimeline.map((item) => {
                const isUpdated = item.changedInVersion === event.version;
                return (
                  <div
                    key={item.id}
                    className={`print-break-inside-avoid flex flex-col gap-2 rounded-xl border p-4 sm:flex-row sm:items-start sm:gap-5 ${
                      isUpdated
                        ? "border-amber-300 bg-amber-50/70"
                        : "border-[#E7E5E4] bg-[#FAF9F7]/50"
                    }`}
                  >
                    <div className="flex items-center gap-2 sm:w-28 sm:flex-col sm:items-start sm:gap-1">
                      <span className="font-mono text-sm font-bold text-[#141413] tabular-nums">
                        {formatTime12h(item.time)}
                      </span>
                      <OwnerPill owner={item.owner} />
                    </div>
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-[#141413]">
                          {item.title}
                        </p>
                        {isUpdated && (
                          <span className="rounded border border-amber-300 bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900 uppercase">
                            Updated v{event.version}
                          </span>
                        )}
                      </div>
                      {item.details && (
                        <p className="mt-1 text-xs leading-relaxed text-stone-700">
                          {item.details}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Selected Menu & Room/AV Setup */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <section className="print-break-inside-avoid rounded-2xl border border-[#E7E5E4] bg-white p-5 sm:p-6">
            <h2 className="font-display text-xl font-medium text-[#141413]">
              Confirmed Menu &amp; Bar ({totals.headcount} covers)
            </h2>
            <div className="mt-4 space-y-3">
              {selectedMenus.map((m) => (
                <div
                  key={m.id}
                  className="flex items-start gap-2.5 border-b border-[#E7E5E4] pb-3 last:border-b-0 last:pb-0"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1B4D3E]" />
                  <div>
                    <p className="text-sm font-semibold text-[#141413]">
                      {m.name}
                    </p>
                    {m.description && (
                      <p className="mt-0.5 text-xs text-stone-600">
                        {m.description}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="print-break-inside-avoid rounded-2xl border border-[#E7E5E4] bg-white p-5 sm:p-6">
            <h2 className="font-display text-xl font-medium text-[#141413]">
              Room Setup &amp; AV Specs
            </h2>
            <div className="mt-4 space-y-4 text-xs leading-relaxed text-stone-700">
              <div>
                <p className="font-semibold tracking-wider text-stone-500 uppercase">
                  Room Layout
                </p>
                <p className="mt-1">{event.roomSetup || "Standard house setup."}</p>
              </div>
              <div>
                <p className="font-semibold tracking-wider text-stone-500 uppercase">
                  AV &amp; Production
                </p>
                <p className="mt-1">{event.avNotes || "No AV requirements listed."}</p>
              </div>
              {event.clientNotes && (
                <div className="rounded-lg border border-[#E7E5E4] bg-[#FAF9F7] p-3">
                  <p className="font-semibold tracking-wider text-stone-500 uppercase">
                    Client Notes
                  </p>
                  <p className="mt-1 text-stone-800">{event.clientNotes}</p>
                </div>
              )}
            </div>
          </section>
        </div>

        <footer className="border-t border-[#E7E5E4] pt-5 text-center text-xs text-stone-500">
          {event.beoNumber} · Version {event.version} · Live Run-Sheet powered by TableSheet
        </footer>
      </main>
    </div>
  );
}
