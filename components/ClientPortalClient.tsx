"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  ChefHat,
  Clock,
  CreditCard,
  Lock,
  MapPin,
  MessageSquare,
  Plus,
  ShieldCheck,
  Trash2,
  Users,
  UtensilsCrossed,
  X,
} from "lucide-react";
import type {
  BeoEvent,
  DietaryEntry,
  DietarySeverity,
  MenuCategory,
} from "@/lib/types";
import {
  computeBeoTotals,
  formatCurrency,
  formatDisplayDate,
  formatTime12h,
  makeId,
} from "@/lib/beo-logic";
import { OwnerPill, SeverityBadge, StatusBadge } from "./StatusBadge";
import { FloorPlanSvg } from "./FloorPlanSvg";
import { computeLayoutTotals } from "@/lib/floorplan";

const CATEGORY_LABELS: Record<MenuCategory, string> = {
  food: "Culinary & Menu Selections",
  beverage: "Beverage & Bar Service",
  addon: "Optional Enhancements",
};

export function ClientPortalClient({
  initialEvent,
}: {
  initialEvent: BeoEvent;
}) {
  const [event, setEvent] = useState<BeoEvent>(initialEvent);
  const [selectedIds, setSelectedIds] = useState<string[]>(
    initialEvent.menuOptions.filter((m) => m.selected).map((m) => m.id)
  );
  const [guaranteedGuests, setGuaranteedGuests] = useState<number>(
    initialEvent.guaranteedGuests ?? initialEvent.expectedGuests
  );
  const [dietaryEntries, setDietaryEntries] = useState<DietaryEntry[]>(
    initialEvent.dietaryEntries
  );
  const [clientNotes, setClientNotes] = useState(initialEvent.clientNotes);
  const [signerName, setSignerName] = useState(
    initialEvent.approvedBy || initialEvent.clientName
  );
  const [submitting, setSubmitting] = useState<
    null | "approve" | "request_changes" | "save_selections"
  >(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [stripeConfigured, setStripeConfigured] = useState(false);
  const [showDepositModal, setShowDepositModal] = useState(false);
  const [depositBusy, setDepositBusy] = useState(false);

  const isDepositHeld =
    event.depositStatus === "held_stripe" ||
    event.depositStatus === "held_demo";

  useEffect(() => {
    let active = true;
    const params =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search)
        : null;
    const sessionId = params?.get("session_id");
    const depositParam = params?.get("deposit");

    const checkUrl = sessionId
      ? `/api/events/${event.id}/deposit?session_id=${encodeURIComponent(sessionId)}`
      : `/api/events/${event.id}/deposit`;

    fetch(checkUrl)
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        if (typeof data.stripeConfigured === "boolean") {
          setStripeConfigured(data.stripeConfigured);
        }
        if (data.verified && data.event) {
          setEvent(data.event);
          setFeedback({
            type: "success",
            text: `Stripe deposit verified! Your room deposit hold is confirmed.`,
          });
        } else if (depositParam === "cancelled") {
          setFeedback({
            type: "error",
            text: "Stripe Checkout was cancelled. Your BEO remains saved.",
          });
        }
      })
      .catch(() => {
        // non-blocking
      });

    return () => {
      active = false;
    };
  }, [event.id]);

  async function handleDepositClick() {
    if (stripeConfigured) {
      setDepositBusy(true);
      setFeedback(null);
      try {
        const res = await fetch(`/api/events/${event.id}/deposit`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ payerName: signerName.trim() || event.clientName }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not start Stripe Checkout");
        if (data.mode === "stripe_live" && data.checkoutUrl) {
          window.location.href = data.checkoutUrl;
          return;
        }
        if (data.event) setEvent(data.event);
      } catch (err) {
        setFeedback({
          type: "error",
          text: err instanceof Error ? err.message : "Deposit failed",
        });
      } finally {
        setDepositBusy(false);
      }
      return;
    }
    setShowDepositModal(true);
  }

  async function confirmDemoDeposit() {
    setDepositBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/events/${event.id}/deposit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payerName: signerName.trim() || event.clientName,
          forceDemo: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not confirm deposit hold");
      if (data.event) setEvent(data.event);
      setShowDepositModal(false);
      setFeedback({
        type: "success",
        text: `Room deposit hold confirmed (Stripe Test Mode). Ref: ${data.event?.depositReference || "demo"}.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Deposit failed",
      });
    } finally {
      setDepositBusy(false);
    }
  }

  const previewEvent = useMemo<BeoEvent>(
    () => ({
      ...event,
      guaranteedGuests,
      menuOptions: event.menuOptions.map((m) => ({
        ...m,
        selected: selectedIds.includes(m.id),
      })),
      dietaryEntries,
      clientNotes,
    }),
    [event, guaranteedGuests, selectedIds, dietaryEntries, clientNotes]
  );

  const totals = useMemo(() => computeBeoTotals(previewEvent), [previewEvent]);
  const layout = useMemo(
    () => computeLayoutTotals(event.floorPlan, totals.headcount, event.currency),
    [event.floorPlan, totals.headcount, event.currency]
  );
  const isLocked = event.status === "approved_locked";
  const [editUnlocked, setEditUnlocked] = useState(false);
  const inputsDisabled = isLocked && !editUnlocked;
  const showConservatoryHero = event.venueName
    .toLowerCase()
    .includes("conservatory");

  function toggleMenu(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function addAllergy() {
    setDietaryEntries((prev) => [
      ...prev,
      {
        id: makeId("diet"),
        guestName: "",
        restriction: "",
        severity: "allergy_severe",
        count: 1,
        notes: "",
      },
    ]);
  }

  function updateAllergy(id: string, patch: Partial<DietaryEntry>) {
    setDietaryEntries((prev) =>
      prev.map((d) => (d.id === id ? { ...d, ...patch } : d))
    );
  }

  function removeAllergy(id: string) {
    setDietaryEntries((prev) => prev.filter((d) => d.id !== id));
  }

  async function submitAction(
    action: "approve" | "request_changes" | "save_selections"
  ) {
    if (!signerName.trim()) {
      setFeedback({
        type: "error",
        text: "Please enter your full name before confirming.",
      });
      return;
    }
    setSubmitting(action);
    setFeedback(null);
    try {
      const cleanedDiet = dietaryEntries.filter((d) => d.restriction.trim());
      const res = await fetch(`/api/events/${event.id}/client-action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          signerName: signerName.trim(),
          guaranteedGuests: Math.max(1, Number(guaranteedGuests) || 1),
          selectedMenuIds: selectedIds,
          dietaryEntries: cleanedDiet,
          clientNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not submit response");
      setEvent(data.event);
      if (action === "approve") {
        setEditUnlocked(false);
      }
      setDietaryEntries(data.event.dietaryEntries);
      setSelectedIds(
        data.event.menuOptions
          .filter((m: { selected: boolean }) => m.selected)
          .map((m: { id: string }) => m.id)
      );
      setFeedback({
        type: "success",
        text:
          action === "approve"
            ? `Thank you, ${signerName.trim()}. Final BEO is now approved and locked for kitchen execution.`
            : action === "request_changes"
              ? "Your change notes have been logged. Our events team will update and confirm shortly."
              : "Selections saved.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save response",
      });
    } finally {
      setSubmitting(null);
    }
  }

  return (
    <div className="min-h-dvh bg-[#FAF8F4]">
      {/* Elegant Minimal Client Header */}
      <header className="border-b border-black/[0.08] bg-white">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1B4D3E] text-white">
              <UtensilsCrossed className="h-4 w-4" />
            </div>
            <div>
              <p className="font-display text-base font-medium leading-none text-[#141413]">
                {event.venueName}
              </p>
              <p className="mt-0.5 text-[10px] font-medium tracking-wider text-stone-500 uppercase">
                Client Event Portal · {event.beoNumber}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge status={event.status} compact />
          </div>
        </div>
      </header>

      <main className="animate-fade-up mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
        {/* Hero Card */}
        <div className="overflow-hidden rounded-2xl border border-black/[0.08] bg-white">
          {showConservatoryHero && (
            <div className="relative h-44 overflow-hidden sm:h-56">
              <img
                src="/images/conservatory-hero.jpg"
                alt={`${event.venueName} private dining conservatory`}
                className="h-full w-full object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#111110]/80 via-[#111110]/20 to-transparent"
              />
              <div className="absolute right-6 bottom-4 left-6 sm:right-8 sm:left-8">
                <p className="font-mono text-[11px] font-medium tracking-wider text-white/95 uppercase">
                  {event.venueName} · {event.beoNumber}
                </p>
              </div>
            </div>
          )}

          <div className="p-6 sm:p-8">
          <p className="text-xs font-semibold tracking-wider text-[#1B4D3E] uppercase">
            Prepared for {event.clientName}
            {event.clientCompany ? ` · ${event.clientCompany}` : ""}
          </p>
          <h1 className="mt-2 font-display text-4xl leading-[1.06] font-medium tracking-[-0.02em] text-[#141413] sm:text-5xl">
            {event.eventName}
          </h1>

          <div className="mt-5 grid grid-cols-1 gap-3 border-t border-black/[0.08] pt-5 sm:grid-cols-3">
            <div className="flex items-center gap-2.5 text-sm text-stone-700">
              <Calendar className="h-4 w-4 shrink-0 text-[#1B4D3E]" />
              <span>{formatDisplayDate(event.eventDate)}</span>
            </div>
            <div className="flex items-center gap-2.5 text-sm text-stone-700">
              <Clock className="h-4 w-4 shrink-0 text-[#1B4D3E]" />
              <span>
                {formatTime12h(event.startTime)} – {formatTime12h(event.endTime)}
              </span>
            </div>
            <div className="flex items-center gap-2.5 text-sm text-stone-700">
              <MapPin className="h-4 w-4 shrink-0 text-[#1B4D3E]" />
              <span>{event.roomName}</span>
            </div>
          </div>

          {isLocked && (
            <div className="mt-6 flex flex-col gap-3 rounded-xl border border-[#1B4D3E]/25 bg-[#1B4D3E]/10 p-4 text-sm text-[#1B4D3E] sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <Lock className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <p className="font-semibold">
                    Final Event Order Approved &amp; Locked
                  </p>
                  <p
                    suppressHydrationWarning
                    className="mt-0.5 text-xs text-[#1B4D3E]/90"
                  >
                    {event.approvedBy ? (
                      <>
                        Signed off by <strong>{event.approvedBy}</strong>
                      </>
                    ) : (
                      <>Confirmed and locked</>
                    )}
                    {event.approvedAt
                      ? ` on ${new Date(event.approvedAt).toLocaleString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        })}`
                      : ""}
                    . Our kitchen and banquet teams are preparing from this confirmed sheet.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditUnlocked((prev) => !prev)}
                className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-lg border border-[#1B4D3E]/30 bg-white px-3.5 py-1.5 text-xs font-medium text-[#1B4D3E] hover:bg-stone-50"
              >
                {editUnlocked
                  ? "Cancel revision editing"
                  : "Need a change? Unlock to request a revision"}
              </button>
            </div>
          )}
          </div>
        </div>

        {/* Step 1: Guaranteed Guest Count */}
        <section className="mt-6 rounded-2xl border border-black/[0.08] bg-white p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="flex items-center gap-2 font-display text-xl font-medium text-[#141413]">
                <Users className="h-5 w-5 text-[#1B4D3E]" />
                Guaranteed Guest Count
              </h2>
              <p className="mt-0.5 text-xs text-stone-500">
                Original estimate was {event.expectedGuests} guests. Confirm your final headcount below.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                inputMode="numeric"
                min={1}
                disabled={inputsDisabled}
                value={guaranteedGuests}
                onChange={(e) =>
                  setGuaranteedGuests(Math.max(1, Number(e.target.value) || 1))
                }
                className="w-28 rounded-xl border border-black/[0.08] bg-[#FAF8F4] px-4 py-2.5 text-center text-lg font-semibold tabular-nums focus:border-[#1B4D3E] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
              />
              <span className="text-sm text-stone-500">guests</span>
            </div>
          </div>
        </section>

        {/* Step 2: Menu & Beverage Selection */}
        <section className="mt-6 rounded-2xl border border-black/[0.08] bg-white p-6">
          <h2 className="font-display text-2xl font-medium text-[#141413]">
            Select Your Menu &amp; Bar
          </h2>
          <p className="mt-1 text-xs text-stone-500">
            Click any option to include or remove it. Your estimated total updates live below.
          </p>

          <div className="mt-5 space-y-6">
            {event.menuOptions.length === 0 ? (
              <p className="rounded-xl border border-dashed border-black/[0.12] bg-[#FAF8F4] p-5 text-center text-xs text-stone-600">
                Menu packages and per-guest pricing are pending confirmation from the venue team.
              </p>
            ) : (
            (["food", "beverage", "addon"] as MenuCategory[]).map((cat) => {
              const items = event.menuOptions.filter((m) => m.category === cat);
              if (items.length === 0) return null;
              return (
                <div key={cat}>
                  <h3 className="text-xs font-semibold tracking-wider text-stone-500 uppercase">
                    {CATEGORY_LABELS[cat]}
                  </h3>
                  <div className="mt-2.5 space-y-2.5">
                    {items.map((opt) => {
                      const active = selectedIds.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={inputsDisabled}
                          onClick={() => toggleMenu(opt.id)}
                          className={`flex w-full items-start justify-between gap-4 rounded-xl border p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-70 ${
                            active
                              ? "border-[#1B4D3E] bg-[#1B4D3E]/[0.04] ring-1 ring-[#1B4D3E]/20"
                              : "border-black/[0.08] bg-white hover:border-stone-300"
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <div
                              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                                active
                                  ? "border-[#1B4D3E] bg-[#1B4D3E] text-white"
                                  : "border-stone-300 bg-white"
                              }`}
                            >
                              {active && <Check className="h-3.5 w-3.5" />}
                            </div>
                            <div>
                              <p className="text-sm font-semibold text-[#141413]">
                                {opt.name}
                              </p>
                              {opt.description && (
                                <p className="mt-1 text-xs leading-relaxed text-stone-600">
                                  {opt.description}
                                </p>
                              )}
                              {opt.dietaryTags.length > 0 && (
                                <div className="mt-2 flex flex-wrap gap-1.5">
                                  {opt.dietaryTags.map((tag) => (
                                    <span
                                      key={tag}
                                      className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-medium text-stone-600"
                                    >
                                      {tag}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="text-sm font-semibold text-[#141413] tabular-nums">
                              {formatCurrency(opt.pricePerGuest, event.currency)}
                            </p>
                            <p className="text-[11px] text-stone-500">per guest</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
            )}
          </div>

          {/* Live Summary */}
          <div className="mt-6 rounded-xl border border-black/[0.08] bg-[#FAF8F4] p-4">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="text-xs text-stone-600">
                <span className="font-semibold text-[#141413]">
                  {totals.selectedCount}
                </span>{" "}
                selected options ·{" "}
                <span className="font-semibold text-[#141413] tabular-nums">
                  {formatCurrency(totals.totalPerGuest, event.currency)}
                </span>
                /guest ×{" "}
                <span className="font-semibold text-[#141413] tabular-nums">
                  {totals.headcount}
                </span>{" "}
                guests ={" "}
                <span className="font-semibold text-[#141413] tabular-nums">
                  {formatCurrency(totals.fnbTotal, event.currency)}
                </span>
                {totals.rentalTotal > 0 && (
                  <>
                    {" "}
                    + rentals{" "}
                    <span className="font-semibold text-[#141413] tabular-nums">
                      {formatCurrency(totals.rentalTotal, event.currency)}
                    </span>
                  </>
                )}
              </div>
              <div className="text-left sm:text-right">
                <p className="text-[10px] font-semibold tracking-wider text-stone-500 uppercase">
                  Estimated Total
                </p>
                <p className="font-display text-2xl font-medium text-[#141413] tabular-nums">
                  {formatCurrency(totals.estimatedTotal, event.currency)}
                </p>
                <p className="mt-0.5 text-[11px] text-stone-500">
                  Excludes applicable local taxes &amp; service charges.
                </p>
              </div>
            </div>
            {layout.rentalLines.length > 0 && (
              <div className="mt-3 grid grid-cols-1 gap-x-8 gap-y-2 border-t border-black/[0.08] pt-3 text-xs sm:grid-cols-2">
                {layout.rentalLines.map((line) => (
                  <div
                    key={line.key}
                    className="flex items-center justify-between gap-2 text-stone-600"
                  >
                    <span>
                      <span className="font-mono font-semibold text-[#141413] tabular-nums">
                        {line.qty}×
                      </span>{" "}
                      {line.label}
                    </span>
                    <span className="tabular-nums text-[#141413]">
                      {formatCurrency(line.total, event.currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Your Room Layout (Read-only) */}
        {event.floorPlan.items.length > 0 && (
          <section className="mt-6 rounded-2xl border border-black/[0.08] bg-white p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl font-medium text-[#141413]">
                  Your Room Layout
                </h2>
                <p className="mt-0.5 text-xs text-stone-500">
                  {event.floorPlan.room.w} m × {event.floorPlan.room.h} m ·{" "}
                  {layout.seats} seated guests across {layout.tableCount} tables. Rentals above match this layout automatically.
                </p>
              </div>
            </div>
            <div className="mt-4">
              <FloorPlanSvg plan={event.floorPlan} highlightNotes={false} />
            </div>
          </section>
        )}

        {/* Step 3: Guest Allergies & Dietary Needs */}
        <section className="mt-6 rounded-2xl border border-black/[0.08] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-medium text-[#141413]">
                Guest Allergies &amp; Dietary Notes
              </h2>
              <p className="mt-0.5 text-xs text-stone-500">
                Any severe allergies added here immediately alert our executive chef.
              </p>
            </div>
            <button
              type="button"
              disabled={inputsDisabled}
              onClick={addAllergy}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-black/[0.08] bg-stone-50 px-3 py-1.5 text-xs font-medium text-[#141413] hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Allergy / Diet
            </button>
          </div>

          <div className="mt-4 space-y-2.5">
            {dietaryEntries.length === 0 ? (
              <p className="rounded-lg border border-dashed border-black/[0.08] p-4 text-center text-xs text-stone-500">
                No allergies listed. Click &ldquo;Add Allergy / Diet&rdquo; to notify the kitchen.
              </p>
            ) : (
              dietaryEntries.map((d) => (
                <div
                  key={d.id}
                  className={`rounded-xl border p-3.5 ${
                    d.severity === "allergy_severe"
                      ? "border-[#B91C1C]/30 bg-[#B91C1C]/[0.03]"
                      : "border-black/[0.08] bg-white"
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-12">
                      <input
                        value={d.restriction}
                        disabled={inputsDisabled}
                        onChange={(e) =>
                          updateAllergy(d.id, { restriction: e.target.value })
                        }
                        placeholder="e.g., Nut Allergy, Celiac, Vegan"
                        className="rounded-lg border border-black/[0.08] bg-white px-2.5 py-1.5 text-sm font-medium sm:col-span-5 focus:border-[#1B4D3E] focus:outline-none disabled:cursor-not-allowed disabled:opacity-65"
                      />
                      <select
                        value={d.severity}
                        disabled={inputsDisabled}
                        onChange={(e) =>
                          updateAllergy(d.id, {
                            severity: e.target.value as DietarySeverity,
                          })
                        }
                        className="rounded-lg border border-black/[0.08] bg-white px-2 py-1.5 text-xs sm:col-span-3 focus:border-[#1B4D3E] focus:outline-none disabled:cursor-not-allowed disabled:opacity-65"
                      >
                        <option value="allergy_severe">Severe Allergy</option>
                        <option value="intolerance">Intolerance</option>
                        <option value="preference">Preference</option>
                      </select>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        disabled={inputsDisabled}
                        value={d.count}
                        onChange={(e) =>
                          updateAllergy(d.id, {
                            count: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="rounded-lg border border-black/[0.08] bg-white px-2.5 py-1.5 text-sm tabular-nums sm:col-span-2 focus:border-[#1B4D3E] focus:outline-none disabled:cursor-not-allowed disabled:opacity-65"
                      />
                      <input
                        value={d.guestName || ""}
                        disabled={inputsDisabled}
                        onChange={(e) =>
                          updateAllergy(d.id, { guestName: e.target.value })
                        }
                        placeholder="Name / Table"
                        className="rounded-lg border border-black/[0.08] bg-white px-2.5 py-1.5 text-xs sm:col-span-2 focus:border-[#1B4D3E] focus:outline-none disabled:cursor-not-allowed disabled:opacity-65"
                      />
                      <div className="flex items-center justify-between gap-2 sm:col-span-12">
                        <input
                          value={d.notes || ""}
                          disabled={inputsDisabled}
                          onChange={(e) =>
                            updateAllergy(d.id, { notes: e.target.value })
                          }
                          placeholder="Optional details (e.g., strict cross-contact)"
                          className="flex-1 rounded-lg border border-black/[0.08] bg-white px-2.5 py-1.5 text-xs text-stone-600 focus:border-[#1B4D3E] focus:outline-none disabled:cursor-not-allowed disabled:opacity-65"
                        />
                        <SeverityBadge severity={d.severity} />
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={inputsDisabled}
                      onClick={() => removeAllergy(d.id)}
                      className="rounded-lg p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Step 4: Timeline & Room Setup Preview */}
        <section className="mt-6 rounded-2xl border border-black/[0.08] bg-white p-6">
          <h2 className="font-display text-2xl font-medium text-[#141413]">
            Event Schedule &amp; Setup
          </h2>
          {event.roomSetup && (
            <p className="mt-2 rounded-lg bg-[#FAF8F4] p-3 text-xs leading-relaxed text-stone-700">
              <strong className="text-[#141413]">Room Setup:</strong>{" "}
              {event.roomSetup}
            </p>
          )}
          <div className="mt-4 divide-y divide-black/[0.06]">
            {event.timelineItems.length === 0 ? (
              <p className="rounded-xl border border-dashed border-black/[0.12] bg-[#FAF8F4] p-5 text-center text-xs text-stone-600">
                Run-of-show timings will be finalized with your coordinator.
              </p>
            ) : (
            event.timelineItems.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:gap-4"
              >
                <span className="w-20 shrink-0 font-mono text-xs font-semibold text-[#141413] tabular-nums">
                  {formatTime12h(item.time)}
                </span>
                <div className="flex-1">
                  <p className="text-sm font-medium text-[#141413]">
                    {item.title}
                  </p>
                  {item.details && (
                    <p className="text-xs text-stone-500">{item.details}</p>
                  )}
                </div>
                <OwnerPill owner={item.owner} />
              </div>
            ))
            )}
          </div>
        </section>

        {/* Step 5: Notes & Sign-Off */}
        <section className="mt-6 rounded-2xl border border-black/[0.08] bg-white p-6">
          <h2 className="flex items-center gap-2 font-display text-2xl font-medium text-[#141413]">
            <MessageSquare className="h-5 w-5 text-[#1B4D3E]" />
            Final Confirmation &amp; Sign-Off
          </h2>
          <div className="mt-4 space-y-4">
            <div>
              <label className="text-xs font-medium text-stone-700">
                Notes or Requested Adjustments
              </label>
              <textarea
                rows={3}
                disabled={inputsDisabled}
                value={clientNotes}
                onChange={(e) => setClientNotes(e.target.value)}
                placeholder="Any special requests, seating tweaks, or timing questions..."
                className="mt-1 w-full rounded-xl border border-black/[0.08] bg-[#FAF8F4] px-3.5 py-2.5 text-sm focus:border-[#1B4D3E] focus:outline-none disabled:cursor-not-allowed disabled:opacity-65"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-stone-700">
                Your Full Name (Sign-Off)
              </label>
              <input
                disabled={inputsDisabled}
                value={signerName}
                onChange={(e) => setSignerName(e.target.value)}
                placeholder="Enter your name"
                className="mt-1 w-full rounded-xl border border-black/[0.08] bg-white px-3.5 py-2.5 text-sm focus:border-[#1B4D3E] focus:outline-none disabled:cursor-not-allowed disabled:opacity-65 sm:max-w-sm"
              />
            </div>

            {feedback && (
              <div
                className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${
                  feedback.type === "success"
                    ? "border-[#1B4D3E]/30 bg-[#1B4D3E]/10 text-[#1B4D3E]"
                    : "animate-shake border-red-200 bg-red-50 text-red-800"
                }`}
              >
                {feedback.type === "success" ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <span>{feedback.text}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                disabled={submitting !== null || inputsDisabled}
                onClick={() => submitAction("approve")}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#1B4D3E] px-6 py-3 text-sm font-medium text-white hover:bg-[#153d31] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <CheckCircle2 className="h-4 w-4" />
                {submitting === "approve"
                  ? "Locking..."
                  : isLocked && !editUnlocked
                    ? "Approved & Locked"
                    : isLocked
                      ? "Re-Confirm & Lock Order"
                      : "Approve & Lock Final Order"}
              </button>
              <button
                type="button"
                disabled={submitting !== null || inputsDisabled}
                onClick={() => submitAction("request_changes")}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-black/[0.08] bg-white px-5 py-3 text-sm font-medium text-[#141413] transition hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting === "request_changes"
                  ? "Sending..."
                  : "Request Changes"}
              </button>
              <button
                type="button"
                disabled={submitting !== null || inputsDisabled}
                onClick={() => submitAction("save_selections")}
                className="text-xs font-medium text-stone-600 underline-offset-4 hover:text-[#141413] hover:underline disabled:cursor-not-allowed disabled:opacity-50"
              >
                Save draft only
              </button>
            </div>
          </div>
        </section>

        {/* Step 6: Optional Room Deposit Hold (via Stripe) */}
        {totals.depositPercent > 0 && (
          <section className="mt-6 rounded-2xl border border-black/[0.08] bg-white p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="flex items-center gap-2 font-display text-2xl font-medium text-[#141413]">
                    <CreditCard className="h-5 w-5 text-[#141413]" />
                    Optional Room Deposit Hold
                  </h2>
                  <span className="rounded-full border border-black/[0.1] bg-stone-100 px-2.5 py-0.5 text-[10px] font-medium text-stone-700">
                    {stripeConfigured ? "Powered by Stripe" : "Preview mode"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-stone-500">
                  Lock your event date with a {totals.depositPercent}% refundable deposit hold ({event.currency}). Remaining balance is settled after the event.
                </p>
              </div>
              <div className="text-left sm:text-right">
                <p className="text-[10px] font-semibold tracking-wider text-stone-500 uppercase">
                  {totals.depositPercent}% Deposit
                </p>
                <p className="font-display text-3xl font-medium text-[#141413] tabular-nums">
                  {formatCurrency(totals.depositAmount, event.currency)}
                </p>
                <p className="text-[11px] text-stone-500 tabular-nums">
                  Remaining: {formatCurrency(totals.remainingBalance, event.currency)}
                </p>
              </div>
            </div>

            {isDepositHeld ? (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1B4D3E]/25 bg-[#1B4D3E]/10 p-4 text-sm text-[#1B4D3E]">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" />
                  <div>
                    <p className="font-semibold">
                      Deposit Held via{" "}
                      {event.depositStatus === "held_stripe"
                        ? "Stripe"
                        : "Stripe Test Mode"}
                    </p>
                    <p
                      suppressHydrationWarning
                      className="mt-0.5 font-mono text-[11px] text-[#1B4D3E]/85"
                    >
                      Ref: {event.depositReference}
                      {event.depositPaidAt
                        ? ` · ${new Date(event.depositPaidAt).toLocaleString("en-US", {
                            month: "short",
                            day: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                          })}`
                        : ""}
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-[#1B4D3E] px-3 py-1 text-xs font-medium text-white">
                  Date Secured
                </span>
              </div>
            ) : (
              <div className="mt-5 flex flex-col gap-3 border-t border-black/[0.08] pt-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-stone-500">
                  {stripeConfigured
                    ? "Redirects securely to Stripe Checkout (card, Apple Pay, or bank transfer)."
                    : "No card is charged — opens a Stripe Test Mode confirmation preview."}
                </p>
                <button
                  type="button"
                  disabled={depositBusy}
                  onClick={handleDepositClick}
                  className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#111110] px-5 py-3 text-sm font-medium text-white hover:bg-stone-800 disabled:opacity-60"
                >
                  <CreditCard className="h-4 w-4" />
                  {depositBusy
                    ? "Opening Stripe..."
                    : `Hold ${totals.depositPercent}% Deposit (${formatCurrency(totals.depositAmount, event.currency)})`}
                </button>
              </div>
            )}
          </section>
        )}

        {/* Subtle client-safe footer */}
        <footer className="mt-10 flex flex-col items-center justify-between gap-2 border-t border-black/[0.08] pt-6 text-xs text-stone-600 sm:flex-row">
          <span>Live Event Sheet · Powered by TableSheet</span>
          <Link
            href={`/e/${event.slug}/runsheet`}
            className="inline-flex items-center gap-1 text-stone-500 hover:text-[#141413]"
          >
            <ChefHat className="h-3.5 w-3.5" />
            Venue staff run-sheet
          </Link>
        </footer>
      </main>

      {/* Stripe Test Mode Deposit Modal */}
      {showDepositModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-4 backdrop-blur-xs"
          onClick={() => setShowDepositModal(false)}
        >
          <div
            className="animate-modal-in max-h-[90dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-2xl border border-black/[0.08] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-[#111110] px-6 py-4 text-white">
              <div className="flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-stone-300" />
                <div>
                  <p className="text-sm font-semibold leading-none">
                    Deposit Hold Preview
                  </p>
                  <p className="mt-0.5 text-[10px] font-medium tracking-wider text-stone-300 uppercase">
                    Preview mode · No charge
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowDepositModal(false)}
                className="rounded-lg p-1 text-stone-300 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-6">
              <div className="rounded-xl border border-black/[0.08] bg-[#FAF8F4] p-4">
                <p className="text-xs text-stone-500">
                  {event.venueName} · {event.beoNumber}
                </p>
                <p className="mt-0.5 text-sm font-semibold text-[#141413]">
                  {event.eventName}
                </p>
                <div className="mt-3 flex items-baseline justify-between border-t border-black/[0.08] pt-2.5">
                  <span className="text-xs text-stone-600">
                    {totals.depositPercent}% room deposit hold
                  </span>
                  <span className="font-display text-2xl font-medium text-[#141413] tabular-nums">
                    {formatCurrency(totals.depositAmount, event.currency)}
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-black/[0.08] p-3.5 text-xs">
                <p className="font-semibold text-stone-700">
                  Demo Test Card (Pre-filled)
                </p>
                <div className="mt-2 flex items-center justify-between font-mono text-sm text-[#141413]">
                  <span>4242 •••• •••• 4242</span>
                  <span className="text-xs text-stone-500">12/28 · CVC 424</span>
                </div>
              </div>

              <p className="text-[11px] leading-relaxed text-stone-600">
                Preview mode — no card is charged. Live venues process deposits via Stripe (Cards &amp; PayNow) or Razorpay/UPI.
              </p>

              <button
                type="button"
                disabled={depositBusy}
                onClick={confirmDemoDeposit}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#1B4D3E] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#153d31] disabled:opacity-60"
              >
                <ShieldCheck className="h-4 w-4" />
                {depositBusy
                  ? "Confirming Hold..."
                  : `Confirm ${formatCurrency(totals.depositAmount, event.currency)} Deposit Hold`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
