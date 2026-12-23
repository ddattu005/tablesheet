import type { PointerEvent as ReactPointerEvent, Ref } from "react";
import type { FloorItem, FloorItemType, FloorPlan } from "@/lib/types";
import { footprint, isOutOfBounds, overlaps, GRID } from "@/lib/floorplan";

const TYPE_STYLE: Record<
  FloorItemType,
  { fill: string; stroke: string; text: string }
> = {
  round: { fill: "#F5F0E6", stroke: "#1B4D3E", text: "#141413" },
  rect: { fill: "#F5F0E6", stroke: "#1B4D3E", text: "#141413" },
  cocktail: { fill: "#FEF3C7", stroke: "#B45309", text: "#78350F" },
  stage: { fill: "#141413", stroke: "#141413", text: "#FFFFFF" },
  bar: { fill: "#EDE9E0", stroke: "#78350F", text: "#451A03" },
  buffet: { fill: "#EAF2EE", stroke: "#1B4D3E", text: "#141413" },
  dance: { fill: "#FAF5EE", stroke: "#A8A29E", text: "#57534E" },
  av: { fill: "#E2E8F0", stroke: "#334155", text: "#0F172A" },
};

function renderSeats(item: FloorItem, cx: number, cy: number) {
  if (item.type === "round" && item.seats > 0) {
    const r = item.w / 2 + 0.24;
    return Array.from({ length: item.seats }, (_, k) => {
      const angle = (2 * Math.PI * k) / item.seats;
      return (
        <circle
          key={k}
          cx={cx + Math.cos(angle) * r}
          cy={cy + Math.sin(angle) * r}
          r={0.14}
          fill="#A8A29E"
          stroke="#FFFFFF"
          strokeWidth={0.03}
        />
      );
    });
  }

  if (item.type === "rect" && item.seats > 0) {
    const perSide = Math.ceil(item.seats / 2);
    const topCount = perSide;
    const botCount = item.seats - topCount;
    const dots: React.ReactNode[] = [];
    for (let i = 0; i < topCount; i += 1) {
      const offsetX =
        cx - item.w / 2 + ((i + 0.5) / Math.max(1, topCount)) * item.w;
      dots.push(
        <circle
          key={`t-${i}`}
          cx={offsetX}
          cy={cy - item.h / 2 - 0.22}
          r={0.14}
          fill="#A8A29E"
          stroke="#FFFFFF"
          strokeWidth={0.03}
        />
      );
    }
    for (let i = 0; i < botCount; i += 1) {
      const offsetX =
        cx - item.w / 2 + ((i + 0.5) / Math.max(1, botCount)) * item.w;
      dots.push(
        <circle
          key={`b-${i}`}
          cx={offsetX}
          cy={cy + item.h / 2 + 0.22}
          r={0.14}
          fill="#A8A29E"
          stroke="#FFFFFF"
          strokeWidth={0.03}
        />
      );
    }
    return dots;
  }

  return null;
}

export function FloorPlanSvg({
  plan,
  highlightNotes = false,
  selectedId = null,
  interactive = false,
  svgRef,
  onItemPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onBackgroundClick,
}: {
  plan: FloorPlan;
  highlightNotes?: boolean;
  selectedId?: string | null;
  interactive?: boolean;
  svgRef?: Ref<SVGSVGElement>;
  onItemPointerDown?: (
    e: ReactPointerEvent<SVGGElement>,
    item: FloorItem
  ) => void;
  onPointerMove?: (e: ReactPointerEvent<SVGSVGElement>) => void;
  onPointerUp?: (e: ReactPointerEvent<SVGSVGElement>) => void;
  onPointerCancel?: (e: ReactPointerEvent<SVGSVGElement>) => void;
  onBackgroundClick?: () => void;
}) {
  const { room, items } = plan;
  const patternId = `fp-grid-${room.w}-${room.h}`;

  const badIds = new Set<string>();
  for (let i = 0; i < items.length; i += 1) {
    if (isOutOfBounds(items[i], room)) badIds.add(items[i].id);
    for (let j = i + 1; j < items.length; j += 1) {
      if (overlaps(items[i], items[j])) {
        badIds.add(items[i].id);
        badIds.add(items[j].id);
      }
    }
  }

  return (
    <svg
      ref={svgRef}
      viewBox={`-0.6 -0.6 ${room.w + 1.2} ${room.h + 1.75}`}
      className="h-auto w-full select-none rounded-xl border border-[#E7E5E4] bg-[#FFFFFF]"
      style={{ touchAction: interactive ? "none" : "auto" }}
      role="img"
      aria-label={`Floor plan ${room.w}m by ${room.h}m with ${items.length} items`}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
    >
      <defs>
        <pattern
          id={patternId}
          width={GRID}
          height={GRID}
          patternUnits="userSpaceOnUse"
        >
          <path
            d={`M ${GRID} 0 L 0 0 0 ${GRID}`}
            fill="none"
            stroke="#ECEAE4"
            strokeWidth={0.025}
          />
        </pattern>
      </defs>

      {/* Room Floor */}
      <rect
        x={0}
        y={0}
        width={room.w}
        height={room.h}
        fill={`url(#${patternId})`}
        stroke="#141413"
        strokeWidth={0.08}
        rx={0.08}
        onClick={onBackgroundClick}
      />

      {/* Items */}
      {items.map((item) => {
        const b = footprint(item);
        const cx = item.x + b.w / 2;
        const cy = item.y + b.h / 2;
        const isBad = badIds.has(item.id);
        const hasNote = Boolean(highlightNotes && item.note && item.note.trim());
        const isSelected = selectedId === item.id;
        const style = TYPE_STYLE[item.type];
        const fill = isBad ? "#FEE2E2" : style.fill;
        const stroke = isSelected
          ? "#1B4D3E"
          : isBad || hasNote
            ? "#B91C1C"
            : style.stroke;
        const strokeWidth = isSelected ? 0.1 : hasNote || isBad ? 0.09 : 0.05;
        const isCircle = item.type === "round" || item.type === "cocktail";

        return (
          <g
            key={item.id}
            className={interactive ? "fp-item-interactive" : undefined}
            onPointerDown={
              onItemPointerDown ? (e) => onItemPointerDown(e, item) : undefined
            }
            style={{ cursor: interactive ? "grab" : "default" }}
          >
            <g transform={`rotate(${item.rotation} ${cx} ${cy})`}>
              {renderSeats(item, cx, cy)}
              {isCircle ? (
                <circle
                  cx={cx}
                  cy={cy}
                  r={item.w / 2}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={strokeWidth}
                  strokeDasharray={isBad ? "0.18 0.12" : undefined}
                />
              ) : (
                <>
                  <rect
                    x={cx - item.w / 2}
                    y={cy - item.h / 2}
                    width={item.w}
                    height={item.h}
                    rx={item.type === "stage" || item.type === "dance" ? 0.12 : 0.08}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={strokeWidth}
                    strokeDasharray={
                      isBad
                        ? "0.2 0.12"
                        : item.type === "dance"
                          ? "0.22 0.14"
                          : undefined
                    }
                  />
                  {item.type === "dance" && (
                    <rect
                      x={cx - item.w / 2 + 0.35}
                      y={cy - item.h / 2 + 0.35}
                      width={Math.max(0.2, item.w - 0.7)}
                      height={Math.max(0.2, item.h - 0.7)}
                      fill="none"
                      stroke="#D6D3D1"
                      strokeWidth={0.04}
                    />
                  )}
                </>
              )}
            </g>

            {/* Upright Label outside rotation */}
            <text
              x={cx}
              y={item.seats > 0 && item.type === "round" ? cy - 0.12 : cy}
              fontSize={item.type === "cocktail" ? 0.24 : 0.34}
              fontWeight={600}
              fill={isBad ? "#991B1B" : style.text}
              textAnchor="middle"
              dominantBaseline="middle"
              pointerEvents="none"
            >
              {item.label}
            </text>
            {item.seats > 0 && item.type === "round" && (
              <text
                x={cx}
                y={cy + 0.28}
                fontSize={0.25}
                fill={isBad ? "#B91C1C" : "#57534E"}
                textAnchor="middle"
                dominantBaseline="middle"
                pointerEvents="none"
              >
                {item.seats} seats
              </text>
            )}

            {/* Crimson allergy / note badge */}
            {hasNote && (
              <g pointerEvents="none">
                <circle
                  cx={item.x + b.w - 0.1}
                  cy={item.y + 0.1}
                  r={0.32}
                  fill="#B91C1C"
                  stroke="#FFFFFF"
                  strokeWidth={0.06}
                />
                <text
                  x={item.x + b.w - 0.1}
                  y={item.y + 0.12}
                  fontSize={0.36}
                  fontWeight={700}
                  fill="#FFFFFF"
                  textAnchor="middle"
                  dominantBaseline="middle"
                >
                  !
                </text>
              </g>
            )}
          </g>
        );
      })}

      {/* Scale Bar & Room Dimensions */}
      <g transform={`translate(0, ${room.h + 0.45})`}>
        <line
          x1={0}
          y1={0.18}
          x2={1}
          y2={0.18}
          stroke="#141413"
          strokeWidth={0.07}
        />
        <line x1={0} y1={0.06} x2={0} y2={0.3} stroke="#141413" strokeWidth={0.05} />
        <line x1={1} y1={0.06} x2={1} y2={0.3} stroke="#141413" strokeWidth={0.05} />
        <text
          x={1.25}
          y={0.2}
          fontSize={0.34}
          fill="#57534E"
          dominantBaseline="middle"
        >
          1 m
        </text>
        <text
          x={room.w}
          y={0.2}
          fontSize={0.34}
          fill="#57534E"
          textAnchor="end"
          dominantBaseline="middle"
        >
          Room: {room.w} m × {room.h} m · Grid: 0.5 m
        </text>
      </g>
    </svg>
  );
}
