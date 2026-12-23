"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Calendar,
  ChefHat,
  Clock,
  ExternalLink,
  PenLine,
  Plus,
  Search,
  Users,
  X,
  Check,
  Copy,
  ShieldCheck,
} from "lucide-react";
import type { BeoEvent, BeoStatus } from "@/lib/types";
import {
  computeBeoTotals,
  formatCurrency,
  formatDisplayDate,
  formatTime12h,
} from "@/lib/beo-logic";
import { computeLayoutTotals } from "@/lib/floorplan";
import { StatusBadge } from "./StatusBadge";

const FILTERS: Array<{ value: "all" | BeoStatus; label: string }> = [
  { value: "all", label: "All Events" },
  { value: "awaiting_client", label: "Awaiting Client" },
  { value: "changes_requested", label: "Changes Requested" },
  { value: "approved_locked", label: "Approved & Locked" },
  { value: "draft", label: "Draft" },
];

export function DashboardClient({
  initialEvents,
}: {
  initialEvents: BeoEvent[];
}) {
  const router = useRouter();
  const [events, setEvents] = useState<BeoEvent[]>(initialEvents);
  const [filter, setFilter] = useState<"all" | BeoStatus>("all");
  const [search, setSearch] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState("");

  const [newForm, setNewForm] = useState({
    eventName: "",
    clientName: "",
    clientCompany: "",
    clientEmail: "",
    eventDate: "2027-01-24",
    startTime: "18:00",
    endTime: "22:00",
    roomName: "Grand Conservatory",
    expectedGuests: 80,
  });

  const stats = useMemo(() => {
    let totalGuests = 0;
    let awaiting = 0;
    let severeAllergies = 0;
    for (const ev of events) {
      const t = computeBeoTotals(ev);
      totalGuests += t.headcount;
      severeAllergies += t.severeAllergyCount;
      if (
        ev.status === "awaiting_client" ||
        ev.status === "changes_requested"
      ) {
        awaiting += 1;
      }
    }
    return { count: events.length, totalGuests, awaiting, severeAllergies };
  }, [events]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      if (filter !== "all" && ev.status !== filter) return false;
      if (!q) return true;
      return (
        ev.eventName.toLowerCase().includes(q) ||
        ev.clientName.toLowerCase().includes(q) ||
        ev.clientCompany.toLowerCase().includes(q) ||
        ev.beoNumber.toLowerCase().includes(q) ||
        ev.roomName.toLowerCase().includes(q)
      );
    });
  }, [events, filter, search]);

  async function copyClientLink(slug: string, id: string) {
    try {
      const url = `${window.location.origin}/e/${slug}`;
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    if (!newForm.eventName.trim() || !newForm.clientName.trim()) {
      setFormError("Event name and client name are required.");
      return;
    }
    setCreating(true);
    try {
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...newForm,
          expectedGuests: Number(newForm.expectedGuests) || 50,
          currency: "INR",
          status: "draft",
          menuOptions: [
            {
              category: "food",
              name: "3-Course Seasonal Plated Dinner",
              description: "Starter, choice of two mains, and seasonal dessert.",
              pricePerGuest: 2600,
              selected: true,
              dietaryTags: ["GF option", "Vegetarian option"],
            },
            {
              category: "beverage",
              name: "Classic Wine, Beer & Craft Cocktail Bar (4 hrs)",
              description: "Curated house wines, craft beer, signature cocktail, and zero-proof options.",
              pricePerGuest: 1500,
              selected: true,
              dietaryTags: ["Zero-proof option"],
            },
          ],
          timelineItems: [
            {
              time: newForm.startTime,
              title: "Doors Open & Welcome Cocktails",
              owner: "bar",
              details: "Greet guests on arrival with welcome drink.",
            },
            {
              time: "19:15",
              title: "Dinner Service Begins",
              owner: "kitchen",
              details: "Run allergy plates first on dedicated tray.",
            },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create event");
      setEvents((prev) => [...prev, data.event]);
      setShowNew(false);
      router.push(`/events/${data.event.id}`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to create event");
    } finally {
      setCreating(false);
    }
  }

  return (
    <main className="animate-fade-up mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-0.5 w-6 rounded-full bg-[#C26D2D]" />
            <p className="text-sm font-medium text-stone-600">
              The Conservatory House, Hyderabad
            </p>
          </div>
          <h1 className="mt-1.5 font-display text-4xl leading-[1.06] font-medium tracking-[-0.02em] text-[#141413] sm:text-5xl">
            Banquet event orders
          </h1>
          <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-stone-600">
            Structured event orders created from client emails via Claude MCP, editable in place, with live client portals and kitchen run-sheets.
          </p>
        </div>

        <div className="flex shrink-0 flex-col gap-3 sm:items-end">
          <div className="relative h-36 w-full overflow-hidden rounded-xl border border-black/[0.08] sm:h-28 sm:w-64 lg:h-32 lg:w-72">
            <img
              src="/images/conservatory-hero.jpg"
              alt="The Conservatory House private dining conservatory"
              className="h-full w-full object-cover"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#111110]/80 via-[#111110]/15 to-transparent"
            />
            <div className="absolute right-3 bottom-2.5 left-3">
              <div className="mb-1 h-0.5 w-6 rounded-full bg-[#C26D2D]" />
              <p className="truncate text-[11px] font-medium tracking-wide text-white/95">
                The Conservatory House · Hyderabad
              </p>
            </div>
          </div>

          <button
            onClick={() => setShowNew(true)}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg border border-black/[0.1] bg-white px-4 py-2.5 text-sm font-medium text-[#141413] hover:bg-stone-50"
          >
            <Plus className="h-4 w-4" />
            New event BEO
          </button>
        </div>
      </div>

      {/* Editorial Hairline KPI Strip (Flat — no boxed card soup) */}
      <div className="mt-9 grid grid-cols-2 gap-y-6 border-y border-black/[0.08] py-6 lg:grid-cols-4 lg:divide-x lg:divide-black/[0.07]">
        <div className="lg:pr-6">
          <p className="font-display text-4xl font-medium tracking-tight text-[#141413] tabular-nums">
            {stats.count}
          </p>
          <p className="mt-1 text-xs text-stone-500">Upcoming events</p>
        </div>
        <div className="lg:px-6">
          <p className="font-display text-4xl font-medium tracking-tight text-[#141413] tabular-nums">
            {stats.totalGuests}
          </p>
          <p className="mt-1 text-xs text-stone-500">Total covers</p>
        </div>
        <div className="lg:px-6">
          <p className="font-display text-4xl font-medium tracking-tight text-amber-800 tabular-nums">
            {stats.awaiting}
          </p>
          <p className="mt-1 text-xs text-stone-500">Awaiting client</p>
        </div>
        <div className="lg:pl-6">
          <p
            className={`font-display text-4xl font-medium tracking-tight tabular-nums ${
              stats.severeAllergies > 0 ? "text-[#B91C1C]" : "text-[#141413]"
            }`}
          >
            {stats.severeAllergies}
          </p>
          <p className="mt-1 text-xs text-stone-500">Severe allergies flagged</p>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => setFilter(f.value)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                filter === f.value
                  ? "border-[#141413] bg-[#141413] text-white"
                  : "border-black/[0.08] bg-white text-stone-600 hover:border-stone-300 hover:text-[#141413]"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search event, client, BEO #..."
            className="w-full rounded-lg border border-black/[0.08] bg-white py-2 pr-3 pl-9 text-sm text-[#141413] placeholder:text-stone-400 focus:border-[#1B4D3E] focus:outline-none"
          />
        </div>
      </div>

      {/* Event Cards */}
      <div className="mt-5 space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-black/[0.08] bg-white p-12 text-center">
            <p className="text-sm font-medium text-stone-700">
              No Banquet Event Orders match your filter.
            </p>
            <p className="mt-1 text-xs text-stone-500">
              Try clearing the search, creating a BEO manually, or asking Claude via MCP.
            </p>
          </div>
        ) : (
          filtered.map((ev) => {
            const totals = computeBeoTotals(ev);
            const layout = computeLayoutTotals(
              ev.floorPlan,
              totals.headcount,
              ev.currency
            );
            return (
              <div
                key={ev.id}
                className="group rounded-xl border border-black/[0.08] bg-white p-5 transition hover:border-stone-300 hover:shadow-xs"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-medium text-stone-500">
                        {ev.beoNumber}
                      </span>
                      {ev.floorPlan.items.length > 0 && (
                        <span
                          className={`text-xs tabular-nums ${
                            layout.capacityShortfall > 0
                              ? "font-medium text-amber-800"
                              : "text-stone-500"
                          }`}
                        >
                          ·{" "}
                          {layout.capacityShortfall > 0
                            ? `${layout.seats} seats (short ${layout.capacityShortfall})`
                            : `${layout.seats} seats`}
                        </span>
                      )}
                      {(ev.depositStatus === "held_stripe" ||
                        ev.depositStatus === "held_demo") && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#1B4D3E]">
                          · <ShieldCheck className="h-3 w-3" />
                          Deposit held
                        </span>
                      )}
                      <StatusBadge status={ev.status} compact />
                      {totals.severeAllergyCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#B91C1C]/25 bg-[#B91C1C]/10 px-2 py-0.5 text-xs font-medium text-[#B91C1C]">
                          <AlertTriangle className="h-3 w-3" />
                          {totals.severeAllergyCount} severe{" "}
                          {totals.severeAllergyCount === 1 ? "allergy" : "allergies"}
                        </span>
                      )}
                    </div>

                    <Link
                      href={`/events/${ev.id}`}
                      className="mt-2 block font-display text-xl font-medium text-[#141413] transition group-hover:text-[#1B4D3E]"
                    >
                      {ev.eventName}
                    </Link>

                    <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-stone-600">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-stone-400" />
                        {formatDisplayDate(ev.eventDate)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-stone-400" />
                        {formatTime12h(ev.startTime)} – {formatTime12h(ev.endTime)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5 text-stone-400" />
                        <span className="tabular-nums font-medium text-[#141413]">
                          {totals.headcount}
                        </span>{" "}
                        {ev.guaranteedGuests ? "guaranteed" : "expected"}
                      </span>
                      <span className="truncate">
                        {ev.clientName}
                        {ev.clientCompany ? ` · ${ev.clientCompany}` : ""} ·{" "}
                        {ev.roomName}
                      </span>
                    </div>

                    {ev.lastChangeSummary && (
                      <p className="mt-2.5 text-xs text-stone-500">
                        <span className="font-medium text-stone-700">
                          Latest update:
                        </span>{" "}
                        {ev.lastChangeSummary}
                      </p>
                    )}
                  </div>

                  {/* Right side: Value + Actions */}
                  <div className="flex flex-col gap-3 border-t border-black/[0.08] pt-4 lg:shrink-0 lg:items-end lg:border-t-0 lg:pt-0">
                    <div className="flex items-baseline gap-2 lg:flex-col lg:items-end lg:gap-0">
                      <span className="text-[11px] font-medium tracking-wider text-stone-500 uppercase">
                        Est. F&amp;B
                      </span>
                      <span className="font-display text-2xl font-medium text-[#141413] tabular-nums">
                        {formatCurrency(totals.estimatedTotal, ev.currency)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link
                        href={`/events/${ev.id}`}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#111110] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-stone-800"
                      >
                        <PenLine className="h-3.5 w-3.5" />
                        Edit BEO
                      </Link>
                      <Link
                        href={`/e/${ev.slug}`}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-stone-600 transition hover:bg-black/[0.04] hover:text-[#141413]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Client portal
                      </Link>
                      <Link
                        href={`/e/${ev.slug}/runsheet`}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-stone-600 transition hover:bg-black/[0.04] hover:text-[#141413]"
                      >
                        <ChefHat className="h-3.5 w-3.5" />
                        Kitchen sheet
                      </Link>
                      <button
                        onClick={() => copyClientLink(ev.slug, ev.id)}
                        className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg p-1.5 text-stone-500 transition hover:bg-black/[0.04] hover:text-[#141413]"
                        title="Copy client portal link"
                      >
                        {copiedId === ev.id ? (
                          <Check className="h-3.5 w-3.5 text-[#1B4D3E]" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* New Event Modal */}
      {showNew && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 p-4 backdrop-blur-xs"
          onClick={() => setShowNew(false)}
        >
          <div
            className="animate-modal-in max-h-[90dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-2xl border border-black/[0.08] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-black/[0.08] px-6 py-4">
              <h2 className="font-display text-xl font-medium text-[#141413]">
                New Banquet Event Order
              </h2>
              <button
                onClick={() => setShowNew(false)}
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-4 p-6">
              {formError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {formError}
                </div>
              )}
              <div>
                <label className="text-xs font-medium text-stone-700">
                  Event Name *
                </label>
                <input
                  required
                  value={newForm.eventName}
                  onChange={(e) =>
                    setNewForm({ ...newForm, eventName: e.target.value })
                  }
                  placeholder="e.g., Horizon Summit Executive Dinner"
                  className="mt-1 w-full rounded-lg border border-black/[0.08] px-3 py-2 text-sm focus:border-[#1B4D3E] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-medium text-stone-700">
                    Client Contact *
                  </label>
                  <input
                    required
                    value={newForm.clientName}
                    onChange={(e) =>
                      setNewForm({ ...newForm, clientName: e.target.value })
                    }
                    placeholder="Maya Verma"
                    className="mt-1 w-full rounded-lg border border-black/[0.08] px-3 py-2 text-sm focus:border-[#1B4D3E] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-stone-700">
                    Company
                  </label>
                  <input
                    value={newForm.clientCompany}
                    onChange={(e) =>
                      setNewForm({ ...newForm, clientCompany: e.target.value })
                    }
                    placeholder="Horizon Ventures"
                    className="mt-1 w-full rounded-lg border border-black/[0.08] px-3 py-2 text-sm focus:border-[#1B4D3E] focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-medium text-stone-700">
                    Event Date *
                  </label>
                  <input
                    required
                    type="date"
                    value={newForm.eventDate}
                    onChange={(e) =>
                      setNewForm({ ...newForm, eventDate: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-black/[0.08] px-3 py-2 text-sm focus:border-[#1B4D3E] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-stone-700">
                    Expected Guests *
                  </label>
                  <input
                    required
                    type="number"
                    inputMode="numeric"
                    min={1}
                    value={newForm.expectedGuests}
                    onChange={(e) =>
                      setNewForm({
                        ...newForm,
                        expectedGuests: Number(e.target.value),
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-black/[0.08] px-3 py-2 text-sm tabular-nums focus:border-[#1B4D3E] focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-stone-700">
                  Room / Space *
                </label>
                <input
                  required
                  value={newForm.roomName}
                  onChange={(e) =>
                    setNewForm({ ...newForm, roomName: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-black/[0.08] px-3 py-2 text-sm focus:border-[#1B4D3E] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNew(false)}
                  className="rounded-lg border border-black/[0.08] px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-lg bg-[#1B4D3E] px-4 py-2 text-sm font-medium text-white hover:bg-[#153d31] disabled:opacity-60"
                >
                  {creating ? "Creating..." : "Create Draft BEO"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
