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
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wider text-stone-500 uppercase">
            The Conservatory House, Hyderabad · Live Operations
          </p>
          <h1 className="mt-1 font-display text-3xl font-medium tracking-tight text-[#141413] sm:text-4xl">
            Banquet Event Orders
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-stone-600">
            Create structured BEOs from messy email threads using Claude MCP, edit details here, share live selection portals with clients, and keep the kitchen synchronized.
          </p>
        </div>

        <button
          onClick={() => setShowNew(true)}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-[#E7E5E4] bg-white px-4 py-2.5 text-sm font-medium text-[#141413] shadow-xs transition hover:border-stone-300 hover:bg-stone-50"
        >
          <Plus className="h-4 w-4" />
          New Event BEO
        </button>
      </div>

      {/* KPI Strip */}
      <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E7E5E4] bg-white p-5">
          <p className="text-xs font-medium text-stone-500">Upcoming Events</p>
          <p className="mt-2 font-display text-3xl font-medium text-[#141413] tabular-nums">
            {stats.count}
          </p>
          <p className="mt-1 text-xs text-stone-500">Active live portals</p>
        </div>
        <div className="rounded-xl border border-[#E7E5E4] bg-white p-5">
          <p className="text-xs font-medium text-stone-500">Total Covers</p>
          <p className="mt-2 font-display text-3xl font-medium text-[#141413] tabular-nums">
            {stats.totalGuests}
          </p>
          <p className="mt-1 text-xs text-stone-500">Guaranteed / expected</p>
        </div>
        <div className="rounded-xl border border-[#E7E5E4] bg-white p-5">
          <p className="text-xs font-medium text-stone-500">Awaiting Client</p>
          <p className="mt-2 font-display text-3xl font-medium text-amber-800 tabular-nums">
            {stats.awaiting}
          </p>
          <p className="mt-1 text-xs text-stone-500">Pending sign-off or revision</p>
        </div>
        <div className="rounded-xl border border-[#E7E5E4] bg-white p-5">
          <p className="text-xs font-medium text-stone-500">Severe Allergies</p>
          <p
            className={`mt-2 font-display text-3xl font-medium tabular-nums ${
              stats.severeAllergies > 0 ? "text-[#B91C1C]" : "text-[#141413]"
            }`}
          >
            {stats.severeAllergies}
          </p>
          <p className="mt-1 text-xs text-stone-500">Flagged for kitchen pass</p>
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
                  : "border-[#E7E5E4] bg-white text-stone-600 hover:border-stone-300 hover:text-[#141413]"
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
            className="w-full rounded-lg border border-[#E7E5E4] bg-white py-2 pr-3 pl-9 text-sm text-[#141413] placeholder:text-stone-400 focus:border-[#1B4D3E] focus:outline-none"
          />
        </div>
      </div>

      {/* Event Cards */}
      <div className="mt-5 space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#E7E5E4] bg-white p-12 text-center">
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
                className="group rounded-xl border border-[#E7E5E4] bg-white p-5 transition hover:border-stone-300 hover:shadow-xs"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-stone-500">
                        {ev.beoNumber}
                      </span>
                      <span className="rounded border border-stone-200 bg-stone-50 px-1.5 py-0.5 font-mono text-[11px] font-medium text-stone-600">
                        v{ev.version}
                      </span>
                      <StatusBadge status={ev.status} compact />
                      {(ev.depositStatus === "held_stripe" ||
                        ev.depositStatus === "held_demo") && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#1B4D3E]/25 bg-[#1B4D3E]/10 px-2 py-0.5 text-xs font-medium text-[#1B4D3E]">
                          <ShieldCheck className="h-3 w-3" />
                          Deposit Held
                        </span>
                      )}
                      {totals.severeAllergyCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#B91C1C]/25 bg-[#B91C1C]/10 px-2 py-0.5 text-xs font-medium text-[#B91C1C]">
                          <AlertTriangle className="h-3 w-3" />
                          {totals.severeAllergyCount} severe{" "}
                          {totals.severeAllergyCount === 1 ? "allergy" : "allergies"}
                        </span>
                      )}
                      {ev.floorPlan.items.length > 0 && (
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium tabular-nums ${
                            layout.capacityShortfall > 0
                              ? "border-amber-300 bg-amber-50 text-amber-800"
                              : "border-stone-200 bg-stone-50 text-stone-700"
                          }`}
                        >
                          {layout.capacityShortfall > 0
                            ? `${layout.seats} seats (short ${layout.capacityShortfall})`
                            : `${layout.seats} seats`}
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
                          Latest (v{ev.version}):
                        </span>{" "}
                        {ev.lastChangeSummary}
                      </p>
                    )}
                  </div>

                  {/* Right side: Value + Actions */}
                  <div className="flex flex-col gap-3 border-t border-[#E7E5E4] pt-4 lg:shrink-0 lg:items-end lg:border-t-0 lg:pt-0">
                    <div className="flex items-baseline gap-2 lg:flex-col lg:items-end lg:gap-0">
                      <span className="text-[11px] font-medium tracking-wider text-stone-500 uppercase">
                        Est. F&amp;B
                      </span>
                      <span className="font-display text-2xl font-medium text-[#141413] tabular-nums">
                        {formatCurrency(totals.estimatedTotal, ev.currency)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/events/${ev.id}`}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#141413] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-stone-800"
                      >
                        <PenLine className="h-3.5 w-3.5" />
                        Edit BEO
                      </Link>
                      <Link
                        href={`/e/${ev.slug}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7E5E4] bg-white px-3 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-50"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Client Portal
                      </Link>
                      <Link
                        href={`/e/${ev.slug}/runsheet`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7E5E4] bg-white px-3 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-50"
                      >
                        <ChefHat className="h-3.5 w-3.5" />
                        Kitchen Sheet
                      </Link>
                      <button
                        onClick={() => copyClientLink(ev.slug, ev.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E7E5E4] bg-white p-1.5 text-stone-500 transition hover:bg-stone-50 hover:text-[#141413]"
                        title="Copy Client Portal Link"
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
            className="w-full max-w-lg rounded-2xl border border-[#E7E5E4] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E7E5E4] px-6 py-4">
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
                  className="mt-1 w-full rounded-lg border border-[#E7E5E4] px-3 py-2 text-sm focus:border-[#1B4D3E] focus:outline-none"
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
                    className="mt-1 w-full rounded-lg border border-[#E7E5E4] px-3 py-2 text-sm focus:border-[#1B4D3E] focus:outline-none"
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
                    className="mt-1 w-full rounded-lg border border-[#E7E5E4] px-3 py-2 text-sm focus:border-[#1B4D3E] focus:outline-none"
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
                    className="mt-1 w-full rounded-lg border border-[#E7E5E4] px-3 py-2 text-sm focus:border-[#1B4D3E] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-stone-700">
                    Expected Guests *
                  </label>
                  <input
                    required
                    type="number"
                    min={1}
                    value={newForm.expectedGuests}
                    onChange={(e) =>
                      setNewForm({
                        ...newForm,
                        expectedGuests: Number(e.target.value),
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[#E7E5E4] px-3 py-2 text-sm tabular-nums focus:border-[#1B4D3E] focus:outline-none"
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
                  className="mt-1 w-full rounded-lg border border-[#E7E5E4] px-3 py-2 text-sm focus:border-[#1B4D3E] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNew(false)}
                  className="rounded-lg border border-[#E7E5E4] px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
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
