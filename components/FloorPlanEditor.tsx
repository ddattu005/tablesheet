"use client";

import {
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  AlertTriangle,
  Copy,
  Download,
  RotateCw,
  Trash2,
} from "lucide-react";
import type {
  FloorItem,
  FloorItemType,
  FloorPlan,
  FloorRotation,
} from "@/lib/types";
import {
  FLOOR_CATALOG,
  FLOOR_ITEM_TYPES,
  autoPlaceItems,
  computeLayoutTotals,
  makeFloorItem,
  snap,
} from "@/lib/floorplan";
import { formatCurrency } from "@/lib/beo-logic";
import { FloorPlanSvg } from "./FloorPlanSvg";

export function FloorPlanEditor({
  plan,
  headcount,
  currency,
  onChange,
}: {
  plan: FloorPlan;
  headcount: number;
  currency: string;
  onChange: (next: FloorPlan) => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<{ id: string; dx: number; dy: number } | null>(null);

  const layout = useMemo(
    () => computeLayoutTotals(plan, headcount, currency),
    [plan, headcount, currency]
  );
  const selected = useMemo(
    () => plan.items.find((i) => i.id === selectedId) || null,
    [plan.items, selectedId]
  );

  function toRoomCoords(e: ReactPointerEvent<Element>) {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    return { x: pt.x, y: pt.y };
  }

  function handleItemPointerDown(
    e: ReactPointerEvent<SVGGElement>,
    item: FloorItem
  ) {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = toRoomCoords(e);
    dragRef.current = { id: item.id, dx: p.x - item.x, dy: p.y - item.y };
    setSelectedId(item.id);
  }

  function handlePointerMove(e: ReactPointerEvent<SVGSVGElement>) {
    const d = dragRef.current;
    if (!d) return;
    const p = toRoomCoords(e);
    const nextX = snap(p.x - d.dx);
    const nextY = snap(p.y - d.dy);
    onChange({
      ...plan,
      items: plan.items.map((it) =>
        it.id === d.id ? { ...it, x: nextX, y: nextY } : it
      ),
    });
  }

  function handlePointerUp() {
    dragRef.current = null;
  }

  function addItem(type: FloorItemType) {
    const tableCount = plan.items.filter((i) => FLOOR_CATALOG[i.type].isTable).length;
    const fresh = makeFloorItem(type, undefined, tableCount);
    const placed = autoPlaceItems(plan.room, [...plan.items, fresh]);
    onChange({ ...plan, items: placed });
    setSelectedId(fresh.id);
  }

  function updateSelected(patch: Partial<FloorItem>) {
    if (!selected) return;
    onChange({
      ...plan,
      items: plan.items.map((it) =>
        it.id === selected.id ? { ...it, ...patch } : it
      ),
    });
  }

  function rotateSelected() {
    if (!selected) return;
    const nextRot = (((selected.rotation + 90) % 360) as FloorRotation);
    updateSelected({ rotation: nextRot });
  }

  function duplicateSelected() {
    if (!selected) return;
    const tableCount = plan.items.filter((i) => FLOOR_CATALOG[i.type].isTable).length;
    const copy = makeFloorItem(
      selected.type,
      {
        ...selected,
        id: undefined,
        x: Number.NaN,
        y: Number.NaN,
        label: FLOOR_CATALOG[selected.type].isTable
          ? `Table ${tableCount + 1}`
          : `${selected.label} Copy`,
      },
      tableCount
    );
    const placed = autoPlaceItems(plan.room, [...plan.items, copy]);
    onChange({ ...plan, items: placed });
    setSelectedId(copy.id);
  }

  function deleteSelected() {
    if (!selected) return;
    onChange({
      ...plan,
      items: plan.items.filter((it) => it.id !== selected.id),
    });
    setSelectedId(null);
  }

  function updateRoom(dim: "w" | "h", raw: string) {
    const val = Number(raw);
    if (!Number.isFinite(val)) return;
    const clamped = Math.min(60, Math.max(4, val));
    onChange({
      ...plan,
      room: { ...plan.room, [dim]: clamped },
    });
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify(plan, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "tablesheet-floorplan.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  const warningCount =
    layout.overlapIds.length + layout.outOfBoundsIds.length;

  return (
    <div className="space-y-4">
      {/* Toolbar: Palette + Room Size */}
      <div className="flex flex-col gap-3 rounded-xl border border-black/[0.08] bg-[#FAF9F7] p-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {FLOOR_ITEM_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => addItem(type)}
              className="rounded-lg border border-black/[0.08] bg-white px-2.5 py-1.5 text-xs font-medium text-[#141413] transition hover:border-[#1B4D3E] hover:text-[#1B4D3E]"
            >
              + {FLOOR_CATALOG[type].shortLabel}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-stone-600">
          <label className="inline-flex items-center gap-1">
            <span>W</span>
            <input
              type="number"
              min={4}
              max={60}
              step={1}
              value={plan.room.w}
              onChange={(e) => updateRoom("w", e.target.value)}
              className="w-14 rounded-md border border-black/[0.08] bg-white px-2 py-1 text-center tabular-nums focus:border-[#1B4D3E] focus:outline-none"
            />
            <span>m</span>
          </label>
          <span className="text-stone-300">×</span>
          <label className="inline-flex items-center gap-1">
            <span>H</span>
            <input
              type="number"
              min={4}
              max={60}
              step={1}
              value={plan.room.h}
              onChange={(e) => updateRoom("h", e.target.value)}
              className="w-14 rounded-md border border-black/[0.08] bg-white px-2 py-1 text-center tabular-nums focus:border-[#1B4D3E] focus:outline-none"
            />
            <span>m</span>
          </label>
          <button
            type="button"
            onClick={exportJson}
            className="inline-flex items-center gap-1 rounded-md border border-black/[0.08] bg-white px-2.5 py-1 font-medium text-stone-700 hover:bg-stone-50"
            title="Export floor plan JSON"
          >
            <Download className="h-3.5 w-3.5" />
            JSON
          </button>
        </div>
      </div>

      {/* Canvas + Side Summary */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="space-y-3 xl:col-span-8">
          <FloorPlanSvg
            plan={plan}
            highlightNotes
            selectedId={selectedId}
            interactive
            svgRef={svgRef}
            onItemPointerDown={handleItemPointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onBackgroundClick={() => setSelectedId(null)}
          />

          {/* Selected Item Inspector */}
          {selected ? (
            <div className="rounded-xl border border-[#1B4D3E]/30 bg-[#1B4D3E]/[0.03] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold tracking-wider text-[#1B4D3E] uppercase">
                  Editing: {FLOOR_CATALOG[selected.type].label}
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={rotateSelected}
                    className="inline-flex items-center gap-1 rounded-md border border-black/[0.08] bg-white px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-50"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    Rotate 90°
                  </button>
                  <button
                    type="button"
                    onClick={duplicateSelected}
                    className="inline-flex items-center gap-1 rounded-md border border-black/[0.08] bg-white px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-50"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Duplicate
                  </button>
                  <button
                    type="button"
                    onClick={deleteSelected}
                    className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                <div className="sm:col-span-5">
                  <label className="text-[11px] font-medium text-stone-600">
                    Label
                  </label>
                  <input
                    value={selected.label}
                    onChange={(e) => updateSelected({ label: e.target.value })}
                    className="mt-0.5 w-full rounded-lg border border-black/[0.08] bg-white px-2.5 py-1.5 text-sm focus:border-[#1B4D3E] focus:outline-none"
                  />
                </div>
                {(selected.type === "round" || selected.type === "rect") && (
                  <div className="sm:col-span-2">
                    <label className="text-[11px] font-medium text-stone-600">
                      Seats
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={24}
                      value={selected.seats}
                      onChange={(e) =>
                        updateSelected({
                          seats: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="mt-0.5 w-full rounded-lg border border-black/[0.08] bg-white px-2.5 py-1.5 text-sm tabular-nums focus:border-[#1B4D3E] focus:outline-none"
                    />
                  </div>
                )}
                <div
                  className={
                    selected.type === "round" || selected.type === "rect"
                      ? "sm:col-span-5"
                      : "sm:col-span-7"
                  }
                >
                  <label className="text-[11px] font-medium text-stone-600">
                    Kitchen / Allergy Note
                  </label>
                  <input
                    value={selected.note || ""}
                    onChange={(e) =>
                      updateSelected({ note: e.target.value || undefined })
                    }
                    placeholder="e.g., Severe peanut allergy — nut-free plate"
                    className="mt-0.5 w-full rounded-lg border border-black/[0.08] bg-white px-2.5 py-1.5 text-sm focus:border-[#B91C1C] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs text-stone-500">
              Drag any table or station on the 0.5 m grid. Click an item to edit its label, seats, allergy note, or rotate 90°.
            </p>
          )}
        </div>

        {/* Live Numbers Side Panel */}
        <div className="space-y-3 rounded-xl border border-black/[0.08] bg-[#FAF9F7] p-4 xl:col-span-4">
          <div className="flex items-center justify-between border-b border-black/[0.08] pb-2.5">
            <span className="text-xs font-semibold tracking-wider text-stone-500 uppercase">
              Room → Numbers
            </span>
            <span className="rounded bg-white px-2 py-0.5 font-mono text-[11px] text-stone-600 ring-1 ring-[#E7E5E4]">
              {plan.items.length} items
            </span>
          </div>

          <div
            className={`rounded-lg border p-3 text-xs ${
              layout.capacityShortfall > 0
                ? "border-amber-300 bg-amber-50 text-amber-900"
                : layout.seats > 0
                  ? "border-[#1B4D3E]/25 bg-[#1B4D3E]/10 text-[#1B4D3E]"
                  : "border-black/[0.08] bg-white text-stone-600"
            }`}
          >
            <div className="flex items-baseline justify-between">
              <span className="font-semibold">Seated Capacity</span>
              <span className="font-mono text-sm font-bold tabular-nums">
                {layout.seats} / {headcount}
              </span>
            </div>
            <p className="mt-1 text-[11px]">
              {layout.capacityShortfall > 0
                ? `Short by ${layout.capacityShortfall} seats — add tables to fit all ${headcount} covers.`
                : layout.seats > 0
                  ? `Fits all ${headcount} covers (${layout.seats - headcount} spare seats).`
                  : "Add round or rectangular tables to track seating."}
            </p>
          </div>

          {warningCount > 0 && (
            <div className="flex items-start gap-2 rounded-lg border border-[#B91C1C]/30 bg-[#B91C1C]/10 p-2.5 text-xs text-[#B91C1C]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {layout.overlapIds.length > 0 &&
                  `${layout.overlapIds.length} overlapping/tight clearance`}
                {layout.overlapIds.length > 0 &&
                  layout.outOfBoundsIds.length > 0 &&
                  " · "}
                {layout.outOfBoundsIds.length > 0 &&
                  `${layout.outOfBoundsIds.length} outside room`}
              </span>
            </div>
          )}

          {/* Priced Rental Lines */}
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-stone-500 uppercase">
              Auto-Calculated Rentals
            </p>
            {layout.rentalLines.length === 0 ? (
              <p className="mt-2 text-xs text-stone-500">
                Place items on the floor plan to calculate rental quantities and cost automatically.
              </p>
            ) : (
              <div className="mt-2 divide-y divide-black/[0.06] text-xs">
                {layout.rentalLines.map((line) => (
                  <div
                    key={line.key}
                    className="flex items-center justify-between py-1.5"
                  >
                    <span className="text-stone-700">
                      <span className="font-mono font-semibold tabular-nums">
                        {line.qty}×
                      </span>{" "}
                      {line.label}
                    </span>
                    <span className="font-medium text-[#141413] tabular-nums">
                      {formatCurrency(line.total, currency)}
                    </span>
                  </div>
                ))}
                <div className="flex items-baseline justify-between pt-2.5">
                  <span className="font-semibold text-[#141413]">
                    Rental Total
                  </span>
                  <span className="font-display text-lg font-medium text-[#141413] tabular-nums">
                    {formatCurrency(layout.rentalTotal, currency)}
                  </span>
                </div>
              </div>
            )}
          </div>

          {layout.flaggedTables.length > 0 && (
            <div className="border-t border-black/[0.08] pt-2.5">
              <p className="text-[11px] font-semibold tracking-wider text-[#B91C1C] uppercase">
                Flagged Tables ({layout.flaggedTables.length})
              </p>
              <ul className="mt-1.5 space-y-1 text-[11px] text-stone-700">
                {layout.flaggedTables.map((f) => (
                  <li key={f.id}>
                    <strong className="text-[#B91C1C]">{f.label}:</strong>{" "}
                    {f.note}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
