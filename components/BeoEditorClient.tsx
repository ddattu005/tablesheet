"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bot,
  Check,
  ChefHat,
  Clock,
  Copy,
  ExternalLink,
  History,
  Plus,
  Save,
  Trash2,
  User,
  UserCheck,
  ShieldCheck,
  QrCode,
} from "lucide-react";
import type {
  BeoEvent,
  BeoRevision,
  DietaryEntry,
  DietarySeverity,
  MenuCategory,
  MenuOption,
  TimelineItem,
  TimelineOwner,
} from "@/lib/types";
import {
  SUPPORTED_CURRENCIES,
  computeBeoTotals,
  formatCurrency,
  makeId,
  shiftTimeString,
} from "@/lib/beo-logic";
import { OwnerPill, SeverityBadge, StatusBadge } from "./StatusBadge";
import { LiveQrCard } from "./LiveQrCard";
import { FloorPlanEditor } from "./FloorPlanEditor";
import { computeLayoutTotals } from "@/lib/floorplan";

export function BeoEditorClient({
  initialEvent,
  initialRevisions,
}: {
  initialEvent: BeoEvent;
  initialRevisions: BeoRevision[];
}) {
  const router = useRouter();
  const [event, setEvent] = useState<BeoEvent>(initialEvent);
  const [revisions, setRevisions] = useState<BeoRevision[]>(initialRevisions);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [changeSummary, setChangeSummary] = useState("");
  const [qrView, setQrView] = useState<"kitchen" | "client">("kitchen");

  const totals = useMemo(() => computeBeoTotals(event), [event]);
  const layout = useMemo(
    () => computeLayoutTotals(event.floorPlan, totals.headcount, event.currency),
    [event.floorPlan, totals.headcount, event.currency]
  );

  function updateField<K extends keyof BeoEvent>(key: K, value: BeoEvent[K]) {
    setEvent((prev) => ({ ...prev, [key]: value }));
  }

  function addMenuOption() {
    const item: MenuOption = {
      id: makeId("opt"),
      category: "food",
      name: "",
      description: "",
      pricePerGuest: 0,
      selected: false,
      dietaryTags: [],
    };
    updateField("menuOptions", [...event.menuOptions, item]);
  }

  function updateMenuOption(id: string, patch: Partial<MenuOption>) {
    updateField(
      "menuOptions",
      event.menuOptions.map((m) => (m.id === id ? { ...m, ...patch } : m))
    );
  }

  function removeMenuOption(id: string) {
    updateField(
      "menuOptions",
      event.menuOptions.filter((m) => m.id !== id)
    );
  }

  function addDietary() {
    const item: DietaryEntry = {
      id: makeId("diet"),
      guestName: "",
      restriction: "",
      severity: "allergy_severe",
      count: 1,
      notes: "",
    };
    updateField("dietaryEntries", [...event.dietaryEntries, item]);
  }

  function updateDietary(id: string, patch: Partial<DietaryEntry>) {
    updateField(
      "dietaryEntries",
      event.dietaryEntries.map((d) => (d.id === id ? { ...d, ...patch } : d))
    );
  }

  function removeDietary(id: string) {
    updateField(
      "dietaryEntries",
      event.dietaryEntries.filter((d) => d.id !== id)
    );
  }

  function addTimeline() {
    const item: TimelineItem = {
      id: makeId("tl"),
      time: "19:00",
      title: "",
      owner: "kitchen",
      details: "",
    };
    updateField("timelineItems", [...event.timelineItems, item]);
  }

  function updateTimeline(id: string, patch: Partial<TimelineItem>) {
    updateField(
      "timelineItems",
      event.timelineItems.map((t) => (t.id === id ? { ...t, ...patch } : t))
    );
  }

  function removeTimeline(id: string) {
    updateField(
      "timelineItems",
      event.timelineItems.filter((t) => t.id !== id)
    );
  }

  function shiftAllTimeline(deltaMinutes: number) {
    updateField(
      "timelineItems",
      event.timelineItems.map((t) => ({
        ...t,
        time: shiftTimeString(t.time, deltaMinutes),
      }))
    );
    setChangeSummary(
      `Shifted entire run-of-show timeline by ${deltaMinutes > 0 ? "+" : ""}${deltaMinutes} minutes.`
    );
  }

  async function handleSave() {
    setSaving(true);
    setErrorMsg(null);
    setSavedNotice(null);
    try {
      const cleanedMenu = event.menuOptions.filter((m) => m.name.trim());
      const cleanedDiet = event.dietaryEntries.filter((d) =>
        d.restriction.trim()
      );
      const cleanedTime = event.timelineItems.filter((t) => t.title.trim());

      const res = await fetch(`/api/events/${event.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          venueName: event.venueName,
          eventName: event.eventName,
          clientName: event.clientName,
          clientCompany: event.clientCompany,
          clientEmail: event.clientEmail,
          eventDate: event.eventDate,
          startTime: event.startTime,
          endTime: event.endTime,
          roomName: event.roomName,
          roomSetup: event.roomSetup,
          avNotes: event.avNotes,
          expectedGuests: Number(event.expectedGuests) || 1,
          guaranteedGuests: event.guaranteedGuests
            ? Number(event.guaranteedGuests)
            : null,
          currency: event.currency,
          depositPercent: Number(event.depositPercent) || 0,
          status: event.status,
          menuOptions: cleanedMenu,
          dietaryEntries: cleanedDiet,
          timelineItems: cleanedTime,
          floorPlan: event.floorPlan,
          clientNotes: event.clientNotes,
          summary: changeSummary.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save BEO");
      setEvent(data.event);
      setRevisions(data.revisions);
      setChangeSummary("");
      setSavedNotice(`Saved & published v${data.event.version} to live portals.`);
      setTimeout(() => setSavedNotice(null), 4000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not save changes");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!confirm(`Delete "${event.eventName}" permanently?`)) return;
    const res = await fetch(`/api/events/${event.id}`, { method: "DELETE" });
    if (res.ok) router.push("/");
  }

  async function copyPath(suffix: string, key: string) {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${suffix}`);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // ignore
    }
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 pb-28 sm:px-6 lg:px-8">
      {/* Top heading */}
      <div className="flex flex-col gap-4 border-b border-[#E7E5E4] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold text-stone-500">
              {event.beoNumber}
            </span>
            <span className="rounded border border-stone-200 bg-white px-2 py-0.5 font-mono text-xs font-medium text-stone-700">
              v{event.version}
            </span>
            <StatusBadge status={event.status} compact />
          </div>
          <h1 className="mt-2 font-display text-3xl font-medium tracking-tight text-[#141413]">
            {event.eventName || "Untitled Event"}
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Changes you publish here update the live Client Portal and Kitchen Run-Sheet immediately and bump the version number.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/e/${event.slug}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7E5E4] bg-white px-3.5 py-2 text-xs font-medium text-stone-800 hover:bg-stone-50"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Open Client Portal
          </Link>
          <Link
            href={`/e/${event.slug}/runsheet`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7E5E4] bg-white px-3.5 py-2 text-xs font-medium text-stone-800 hover:bg-stone-50"
          >
            <ChefHat className="h-3.5 w-3.5" />
            Open Kitchen Sheet
          </Link>
        </div>
      </div>

      {errorMsg && (
        <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {errorMsg}
        </div>
      )}
      {savedNotice && (
        <div className="mt-5 flex items-center gap-2 rounded-xl border border-[#1B4D3E]/25 bg-[#1B4D3E]/10 px-4 py-3 text-sm font-medium text-[#1B4D3E]">
          <Check className="h-4 w-4" />
          {savedNotice}
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Main Editor */}
        <div className="space-y-6 lg:col-span-8">
          {/* Event Details */}
          <section className="rounded-xl border border-[#E7E5E4] bg-white p-5 sm:p-6">
            <h2 className="font-display text-xl font-medium text-[#141413]">
              Event &amp; Guest Details
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="text-xs font-medium text-stone-600">
                  Event Name
                </label>
                <input
                  value={event.eventName}
                  onChange={(e) => updateField("eventName", e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E7E5E4] px-3 py-2 text-sm focus:border-[#1B4D3E] focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-stone-600">
                  Client Name
                </label>
                <input
                  value={event.clientName}
                  onChange={(e) => updateField("clientName", e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E7E5E4] px-3 py-2 text-sm focus:border-[#1B4D3E] focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-stone-600">
                  Client Company
                </label>
                <input
                  value={event.clientCompany}
                  onChange={(e) => updateField("clientCompany", e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E7E5E4] px-3 py-2 text-sm focus:border-[#1B4D3E] focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-stone-600">
                  Event Date
                </label>
                <input
                  type="date"
                  value={event.eventDate}
                  onChange={(e) => updateField("eventDate", e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E7E5E4] px-3 py-2 text-sm focus:border-[#1B4D3E] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-stone-600">
                    Start
                  </label>
                  <input
                    type="time"
                    value={event.startTime}
                    onChange={(e) => updateField("startTime", e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#E7E5E4] px-3 py-2 text-sm tabular-nums focus:border-[#1B4D3E] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-stone-600">
                    End
                  </label>
                  <input
                    type="time"
                    value={event.endTime}
                    onChange={(e) => updateField("endTime", e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#E7E5E4] px-3 py-2 text-sm tabular-nums focus:border-[#1B4D3E] focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-stone-600">
                  Room / Space
                </label>
                <input
                  value={event.roomName}
                  onChange={(e) => updateField("roomName", e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E7E5E4] px-3 py-2 text-sm focus:border-[#1B4D3E] focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-stone-600">
                  Status
                </label>
                <select
                  value={event.status}
                  onChange={(e) =>
                    updateField("status", e.target.value as BeoEvent["status"])
                  }
                  className="mt-1 w-full rounded-lg border border-[#E7E5E4] bg-white px-3 py-2 text-sm focus:border-[#1B4D3E] focus:outline-none"
                >
                  <option value="draft">Draft (internal only)</option>
                  <option value="awaiting_client">Awaiting Client Approval</option>
                  <option value="changes_requested">Changes Requested</option>
                  <option value="approved_locked">Approved &amp; Locked</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-stone-600">
                  Currency (International)
                </label>
                <select
                  value={event.currency}
                  onChange={(e) => updateField("currency", e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E7E5E4] bg-white px-3 py-2 text-sm focus:border-[#1B4D3E] focus:outline-none"
                >
                  {SUPPORTED_CURRENCIES.map((cur) => (
                    <option key={cur} value={cur}>
                      {cur}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-stone-600">
                  Optional Room Deposit Hold (Stripe)
                </label>
                <select
                  value={event.depositPercent}
                  onChange={(e) =>
                    updateField("depositPercent", Number(e.target.value))
                  }
                  className="mt-1 w-full rounded-lg border border-[#E7E5E4] bg-white px-3 py-2 text-sm focus:border-[#1B4D3E] focus:outline-none"
                >
                  <option value={0}>No deposit required (0%)</option>
                  <option value={25}>25% room deposit hold</option>
                  <option value={50}>50% room deposit hold</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-stone-600">
                  Expected Guests
                </label>
                <input
                  type="number"
                  min={1}
                  value={event.expectedGuests}
                  onChange={(e) =>
                    updateField("expectedGuests", Number(e.target.value))
                  }
                  className="mt-1 w-full rounded-lg border border-[#E7E5E4] px-3 py-2 text-sm tabular-nums focus:border-[#1B4D3E] focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-stone-600">
                  Guaranteed Guests (Final Count)
                </label>
                <input
                  type="number"
                  min={1}
                  value={event.guaranteedGuests ?? ""}
                  onChange={(e) =>
                    updateField(
                      "guaranteedGuests",
                      e.target.value ? Number(e.target.value) : null
                    )
                  }
                  placeholder={`Defaults to ${event.expectedGuests}`}
                  className="mt-1 w-full rounded-lg border border-[#E7E5E4] px-3 py-2 text-sm tabular-nums focus:border-[#1B4D3E] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-medium text-stone-600">
                  Room Setup &amp; Seating
                </label>
                <textarea
                  rows={2}
                  value={event.roomSetup}
                  onChange={(e) => updateField("roomSetup", e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E7E5E4] px-3 py-2 text-sm focus:border-[#1B4D3E] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-medium text-stone-600">
                  AV &amp; Production Notes
                </label>
                <textarea
                  rows={2}
                  value={event.avNotes}
                  onChange={(e) => updateField("avNotes", e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E7E5E4] px-3 py-2 text-sm focus:border-[#1B4D3E] focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* Room Layout — Floor Plan */}
          <section className="rounded-xl border border-[#E7E5E4] bg-white p-5 sm:p-6">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-medium text-[#141413]">
                  Room Layout — Floor Plan
                </h2>
                <p className="text-xs text-stone-500">
                  Social Tables draws the room. TableSheet turns the room into the numbers — drag items to reprice rentals, check covers, and flag allergy tables.
                </p>
              </div>
            </div>
            <FloorPlanEditor
              plan={event.floorPlan}
              headcount={totals.headcount}
              currency={event.currency}
              onChange={(next) => updateField("floorPlan", next)}
            />
          </section>

          {/* Menu & Bar Packages */}
          <section className="rounded-xl border border-[#E7E5E4] bg-white p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-xl font-medium text-[#141413]">
                  Menu &amp; Bar Packages
                </h2>
                <p className="text-xs text-stone-500">
                  Toggle selected defaults; clients can adjust selections on their live portal.
                </p>
              </div>
              <button
                type="button"
                onClick={addMenuOption}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E7E5E4] bg-stone-50 px-3 py-1.5 text-xs font-medium text-[#141413] hover:bg-stone-100"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Option
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {event.menuOptions.map((opt) => (
                <div
                  key={opt.id}
                  className={`rounded-xl border p-3.5 transition ${
                    opt.selected
                      ? "border-[#1B4D3E]/35 bg-[#1B4D3E]/[0.03]"
                      : "border-[#E7E5E4] bg-white"
                  }`}
                >
                  <div className="flex flex-wrap items-start gap-3">
                    <label className="mt-1 flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={opt.selected}
                        onChange={(e) =>
                          updateMenuOption(opt.id, {
                            selected: e.target.checked,
                          })
                        }
                        className="h-4 w-4 rounded accent-[#1B4D3E]"
                      />
                    </label>
                    <div className="grid min-w-0 flex-1 grid-cols-1 gap-2 sm:grid-cols-12">
                      <input
                        value={opt.name}
                        onChange={(e) =>
                          updateMenuOption(opt.id, { name: e.target.value })
                        }
                        placeholder="Package name"
                        className="rounded-lg border border-[#E7E5E4] bg-white px-2.5 py-1.5 text-sm font-medium sm:col-span-6 focus:border-[#1B4D3E] focus:outline-none"
                      />
                      <select
                        value={opt.category}
                        onChange={(e) =>
                          updateMenuOption(opt.id, {
                            category: e.target.value as MenuCategory,
                          })
                        }
                        className="rounded-lg border border-[#E7E5E4] bg-white px-2 py-1.5 text-xs sm:col-span-3 focus:border-[#1B4D3E] focus:outline-none"
                      >
                        <option value="food">Food</option>
                        <option value="beverage">Beverage</option>
                        <option value="addon">Add-on</option>
                      </select>
                      <div className="relative sm:col-span-3">
                        <input
                          type="number"
                          min={0}
                          step="1"
                          value={opt.pricePerGuest}
                          onChange={(e) =>
                            updateMenuOption(opt.id, {
                              pricePerGuest: Number(e.target.value) || 0,
                            })
                          }
                          className="w-full rounded-lg border border-[#E7E5E4] bg-white px-2.5 py-1.5 pr-12 text-sm tabular-nums focus:border-[#1B4D3E] focus:outline-none"
                        />
                        <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[11px] text-stone-400">
                          /guest
                        </span>
                      </div>
                      <input
                        value={opt.description}
                        onChange={(e) =>
                          updateMenuOption(opt.id, {
                            description: e.target.value,
                          })
                        }
                        placeholder="Short menu description"
                        className="rounded-lg border border-[#E7E5E4] bg-white px-2.5 py-1.5 text-xs text-stone-600 sm:col-span-12 focus:border-[#1B4D3E] focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => removeMenuOption(opt.id)}
                      className="rounded-lg p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600"
                      title="Remove option"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Dietary & Allergies */}
          <section className="rounded-xl border border-[#E7E5E4] bg-white p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-xl font-medium text-[#141413]">
                  Dietary &amp; Severe Allergy Roster
                </h2>
                <p className="text-xs text-stone-500">
                  Severe allergies trigger crimson callouts at the top of the Kitchen Run-Sheet.
                </p>
              </div>
              <button
                type="button"
                onClick={addDietary}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E7E5E4] bg-stone-50 px-3 py-1.5 text-xs font-medium text-[#141413] hover:bg-stone-100"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Entry
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {event.dietaryEntries.length === 0 ? (
                <p className="rounded-lg border border-dashed border-[#E7E5E4] p-4 text-center text-xs text-stone-500">
                  No dietary restrictions recorded yet.
                </p>
              ) : (
                event.dietaryEntries.map((d) => (
                  <div
                    key={d.id}
                    className={`rounded-xl border p-3.5 ${
                      d.severity === "allergy_severe"
                        ? "border-[#B91C1C]/30 bg-[#B91C1C]/[0.03]"
                        : "border-[#E7E5E4] bg-white"
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-12">
                        <input
                          value={d.restriction}
                          onChange={(e) =>
                            updateDietary(d.id, { restriction: e.target.value })
                          }
                          placeholder="e.g., Severe Tree Nut Allergy"
                          className="rounded-lg border border-[#E7E5E4] bg-white px-2.5 py-1.5 text-sm font-medium sm:col-span-5 focus:border-[#1B4D3E] focus:outline-none"
                        />
                        <select
                          value={d.severity}
                          onChange={(e) =>
                            updateDietary(d.id, {
                              severity: e.target.value as DietarySeverity,
                            })
                          }
                          className="rounded-lg border border-[#E7E5E4] bg-white px-2 py-1.5 text-xs sm:col-span-3 focus:border-[#1B4D3E] focus:outline-none"
                        >
                          <option value="allergy_severe">Severe Allergy</option>
                          <option value="intolerance">Intolerance</option>
                          <option value="preference">Preference</option>
                        </select>
                        <input
                          type="number"
                          min={1}
                          value={d.count}
                          onChange={(e) =>
                            updateDietary(d.id, {
                              count: Math.max(1, Number(e.target.value) || 1),
                            })
                          }
                          className="rounded-lg border border-[#E7E5E4] bg-white px-2.5 py-1.5 text-sm tabular-nums sm:col-span-2 focus:border-[#1B4D3E] focus:outline-none"
                          title="Guest count"
                        />
                        <input
                          value={d.guestName || ""}
                          onChange={(e) =>
                            updateDietary(d.id, { guestName: e.target.value })
                          }
                          placeholder="Table / Name"
                          className="rounded-lg border border-[#E7E5E4] bg-white px-2.5 py-1.5 text-xs sm:col-span-2 focus:border-[#1B4D3E] focus:outline-none"
                        />
                        <div className="flex items-center gap-2 sm:col-span-12">
                          <input
                            value={d.notes || ""}
                            onChange={(e) =>
                              updateDietary(d.id, { notes: e.target.value })
                            }
                            placeholder="Kitchen prep / cross-contact instructions"
                            className="flex-1 rounded-lg border border-[#E7E5E4] bg-white px-2.5 py-1.5 text-xs text-stone-600 focus:border-[#1B4D3E] focus:outline-none"
                          />
                          <SeverityBadge severity={d.severity} />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeDietary(d.id)}
                        className="rounded-lg p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Run-of-Show Timeline */}
          <section className="rounded-xl border border-[#E7E5E4] bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-medium text-[#141413]">
                  Run-of-Show Timeline
                </h2>
                <p className="text-xs text-stone-500">
                  Edited cues automatically display an amber &ldquo;Updated&rdquo; badge on the Kitchen Run-Sheet.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => shiftAllTimeline(15)}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100"
                  title="Shift all timeline cues forward by 15 minutes"
                >
                  <Clock className="h-3.5 w-3.5" />
                  +15m All
                </button>
                <button
                  type="button"
                  onClick={addTimeline}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E7E5E4] bg-stone-50 px-3 py-1.5 text-xs font-medium text-[#141413] hover:bg-stone-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Cue
                </button>
              </div>
            </div>

            <div className="mt-4 space-y-2.5">
              {event.timelineItems.map((t) => (
                <div
                  key={t.id}
                  className="rounded-xl border border-[#E7E5E4] bg-[#FAF9F7]/60 p-3"
                >
                  <div className="flex items-start gap-2">
                    <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-12">
                      <input
                        type="time"
                        value={t.time}
                        onChange={(e) =>
                          updateTimeline(t.id, { time: e.target.value })
                        }
                        className="rounded-lg border border-[#E7E5E4] bg-white px-2.5 py-1.5 text-sm font-medium tabular-nums sm:col-span-3 focus:border-[#1B4D3E] focus:outline-none"
                      />
                      <input
                        value={t.title}
                        onChange={(e) =>
                          updateTimeline(t.id, { title: e.target.value })
                        }
                        placeholder="Cue title"
                        className="rounded-lg border border-[#E7E5E4] bg-white px-2.5 py-1.5 text-sm font-medium sm:col-span-6 focus:border-[#1B4D3E] focus:outline-none"
                      />
                      <select
                        value={t.owner}
                        onChange={(e) =>
                          updateTimeline(t.id, {
                            owner: e.target.value as TimelineOwner,
                          })
                        }
                        className="rounded-lg border border-[#E7E5E4] bg-white px-2 py-1.5 text-xs sm:col-span-3 focus:border-[#1B4D3E] focus:outline-none"
                      >
                        <option value="kitchen">Kitchen</option>
                        <option value="banquet">Banquet</option>
                        <option value="bar">Bar</option>
                        <option value="av">AV</option>
                        <option value="vendor">Vendor</option>
                      </select>
                      <div className="flex items-center gap-2 sm:col-span-12">
                        <input
                          value={t.details}
                          onChange={(e) =>
                            updateTimeline(t.id, { details: e.target.value })
                          }
                          placeholder="Cue execution notes"
                          className="flex-1 rounded-lg border border-[#E7E5E4] bg-white px-2.5 py-1.5 text-xs text-stone-600 focus:border-[#1B4D3E] focus:outline-none"
                        />
                        <OwnerPill owner={t.owner} />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeTimeline(t.id)}
                      className="rounded-lg p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Client Notes */}
          <section className="rounded-xl border border-[#E7E5E4] bg-white p-5 sm:p-6">
            <h2 className="font-display text-xl font-medium text-[#141413]">
              Client Notes
            </h2>
            <textarea
              rows={3}
              value={event.clientNotes}
              onChange={(e) => updateField("clientNotes", e.target.value)}
              placeholder="Special seating, VIP requests, or client questions..."
              className="mt-3 w-full rounded-lg border border-[#E7E5E4] px-3 py-2 text-sm focus:border-[#1B4D3E] focus:outline-none"
            />
          </section>
        </div>

        {/* Right Rail */}
        <aside className="space-y-5 lg:col-span-4">
          {/* Deterministic Summary */}
          <div className="rounded-xl border border-[#E7E5E4] bg-white p-5">
            <h3 className="text-xs font-semibold tracking-wider text-stone-500 uppercase">
              Calculated Summary
            </h3>
            <div className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-stone-600">Headcount</span>
                <span className="font-semibold tabular-nums">
                  {totals.headcount} guests
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-600">Food per guest</span>
                <span className="tabular-nums">
                  {formatCurrency(totals.selectedFoodPerGuest, event.currency)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-600">Beverage per guest</span>
                <span className="tabular-nums">
                  {formatCurrency(
                    totals.selectedBeveragePerGuest,
                    event.currency
                  )}
                </span>
              </div>
              {totals.selectedAddonPerGuest > 0 && (
                <div className="flex justify-between">
                  <span className="text-stone-600">Add-ons per guest</span>
                  <span className="tabular-nums">
                    {formatCurrency(
                      totals.selectedAddonPerGuest,
                      event.currency
                    )}
                  </span>
                </div>
              )}
              {event.floorPlan.items.length > 0 && (
                <div className="flex justify-between">
                  <span className="text-stone-600">Seated capacity</span>
                  <span
                    className={`font-semibold tabular-nums ${
                      layout.capacityShortfall > 0
                        ? "text-amber-700"
                        : "text-[#1B4D3E]"
                    }`}
                  >
                    {layout.seats} / {totals.headcount}
                  </span>
                </div>
              )}
              <div className="flex justify-between border-t border-[#E7E5E4] pt-2.5">
                <span className="text-stone-600">F&amp;B subtotal</span>
                <span className="tabular-nums">
                  {formatCurrency(totals.fnbTotal, event.currency)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-600">Layout rentals</span>
                <span className="tabular-nums">
                  {formatCurrency(totals.rentalTotal, event.currency)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#E7E5E4] pt-2.5">
                <span className="font-medium text-[#141413]">
                  Estimated Total
                </span>
                <span className="font-display text-2xl font-medium text-[#141413] tabular-nums">
                  {formatCurrency(totals.estimatedTotal, event.currency)}
                </span>
              </div>
              {totals.depositPercent > 0 && (
                <div className="flex items-center justify-between rounded-lg bg-[#FAF9F7] px-3 py-2 text-xs">
                  <span className="text-stone-600">
                    {totals.depositPercent}% Room Deposit
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#141413] tabular-nums">
                    {formatCurrency(totals.depositAmount, event.currency)}
                    {(event.depositStatus === "held_stripe" ||
                      event.depositStatus === "held_demo") && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-[#1B4D3E]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#1B4D3E]">
                        <ShieldCheck className="h-2.5 w-2.5" />
                        Held
                      </span>
                    )}
                  </span>
                </div>
              )}
              <p className="text-[11px] text-stone-400">
                F&amp;B ({totals.headcount} guests) + priced floor-plan rentals ({event.currency}). Excludes venue tax &amp; service charge.
              </p>
            </div>

            {totals.severeAllergyCount > 0 && (
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-[#B91C1C]/25 bg-[#B91C1C]/10 p-3 text-xs text-[#B91C1C]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  <strong>{totals.severeAllergyCount} severe allergy</strong>{" "}
                  {totals.severeAllergyCount === 1 ? "cover" : "covers"} flagged
                  for kitchen separation.
                </span>
              </div>
            )}
          </div>

          {/* Shareable Live Links */}
          <div className="rounded-xl border border-[#E7E5E4] bg-white p-5">
            <h3 className="text-xs font-semibold tracking-wider text-stone-500 uppercase">
              Shareable Live Portals
            </h3>
            <div className="mt-3 space-y-2.5">
              <div className="rounded-lg border border-[#E7E5E4] bg-[#FAF9F7] p-3">
                <p className="text-xs font-semibold text-[#141413]">
                  Client Selection &amp; Approval Link
                </p>
                <p className="mt-0.5 truncate font-mono text-[11px] text-stone-500">
                  /e/{event.slug}
                </p>
                <div className="mt-2.5 flex gap-2">
                  <button
                    type="button"
                    onClick={() => copyPath(`/e/${event.slug}`, "client")}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-md bg-white px-2.5 py-1.5 text-xs font-medium text-stone-800 ring-1 ring-[#E7E5E4] hover:bg-stone-50"
                  >
                    {copiedKey === "client" ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#1B4D3E]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy Link
                      </>
                    )}
                  </button>
                  <Link
                    href={`/e/${event.slug}`}
                    className="inline-flex items-center justify-center rounded-md bg-[#1B4D3E] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#153d31]"
                  >
                    Open
                  </Link>
                </div>
              </div>

              <div className="rounded-lg border border-[#E7E5E4] bg-[#FAF9F7] p-3">
                <p className="text-xs font-semibold text-[#141413]">
                  Kitchen &amp; Vendor Run-Sheet
                </p>
                <p className="mt-0.5 truncate font-mono text-[11px] text-stone-500">
                  /e/{event.slug}/runsheet
                </p>
                <div className="mt-2.5 flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      copyPath(`/e/${event.slug}/runsheet`, "kitchen")
                    }
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-md bg-white px-2.5 py-1.5 text-xs font-medium text-stone-800 ring-1 ring-[#E7E5E4] hover:bg-stone-50"
                  >
                    {copiedKey === "kitchen" ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#1B4D3E]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy Link
                      </>
                    )}
                  </button>
                  <Link
                    href={`/e/${event.slug}/runsheet`}
                    className="inline-flex items-center justify-center rounded-md bg-[#141413] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-stone-800"
                  >
                    Open
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* Live Scannable QR Codes */}
          <div className="rounded-xl border border-[#E7E5E4] bg-white p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-stone-500 uppercase">
                <QrCode className="h-3.5 w-3.5" />
                Live QR Pass
              </h3>
              <div className="flex rounded-lg border border-[#E7E5E4] bg-[#FAF9F7] p-0.5 text-[11px] font-medium">
                <button
                  type="button"
                  onClick={() => setQrView("kitchen")}
                  className={`rounded-md px-2 py-0.5 transition ${
                    qrView === "kitchen"
                      ? "bg-[#141413] text-white"
                      : "text-stone-600 hover:text-[#141413]"
                  }`}
                >
                  Kitchen
                </button>
                <button
                  type="button"
                  onClick={() => setQrView("client")}
                  className={`rounded-md px-2 py-0.5 transition ${
                    qrView === "client"
                      ? "bg-[#1B4D3E] text-white"
                      : "text-stone-600 hover:text-[#141413]"
                  }`}
                >
                  Client
                </button>
              </div>
            </div>
            <div className="mt-3">
              {qrView === "kitchen" ? (
                <LiveQrCard
                  path={`/e/${event.slug}/pass`}
                  title="Live Event Pass QR"
                  subtitle={`Scan on phone for bespoke live v${event.version} pass & kitchen allergies.`}
                  size={156}
                  filename={`${event.beoNumber}-live-pass-qr.png`}
                  showUrl
                />
              ) : (
                <LiveQrCard
                  path={`/e/${event.slug}`}
                  title="Client Approval QR"
                  subtitle="Host scans to select menus, add allergies & lock the final BEO."
                  size={156}
                  filename={`${event.beoNumber}-client-qr.png`}
                  showUrl
                />
              )}
            </div>
          </div>

          {/* Revision History */}
          <div className="rounded-xl border border-[#E7E5E4] bg-white p-5">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-stone-500 uppercase">
              <History className="h-3.5 w-3.5" />
              Live Version History
            </h3>
            <div className="mt-4 space-y-4">
              {revisions.map((rev) => {
                const Icon =
                  rev.actor === "claude_mcp"
                    ? Bot
                    : rev.actor === "client_host"
                      ? UserCheck
                      : User;
                const badgeClass =
                  rev.actor === "claude_mcp"
                    ? "bg-amber-50 text-amber-800 border-amber-200"
                    : rev.actor === "client_host"
                      ? "bg-[#1B4D3E]/10 text-[#1B4D3E] border-[#1B4D3E]/25"
                      : "bg-stone-100 text-stone-700 border-stone-200";
                return (
                  <div
                    key={rev.id}
                    className="relative border-l-2 border-[#E7E5E4] pl-3.5"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[11px] font-semibold text-[#141413]">
                        v{rev.version}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${badgeClass}`}
                      >
                        <Icon className="h-2.5 w-2.5" />
                        {rev.actorName}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-stone-600">
                      {rev.summary}
                    </p>
                    <p
                      suppressHydrationWarning
                      className="mt-0.5 text-[10px] text-stone-400"
                    >
                      {new Date(rev.createdAt).toLocaleString("en-US", {
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={handleDelete}
            className="w-full rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-700 transition hover:bg-red-50"
          >
            Delete This BEO
          </button>
        </aside>
      </div>

      {/* Sticky Save Bar */}
      <div className="fixed right-0 bottom-0 left-0 z-30 border-t border-[#E7E5E4] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <input
            value={changeSummary}
            onChange={(e) => setChangeSummary(e.target.value)}
            placeholder="Optional change note for kitchen & client (e.g., 'Confirmed dairy-free risotto')"
            className="flex-1 rounded-lg border border-[#E7E5E4] bg-[#FAF9F7] px-3 py-2 text-xs text-[#141413] placeholder:text-stone-400 focus:border-[#1B4D3E] focus:outline-none sm:max-w-md"
          />
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1B4D3E] px-5 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-[#153d31] disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? "Publishing..." : `Save & Publish v${event.version + 1}`}
          </button>
        </div>
      </div>
    </main>
  );
}
