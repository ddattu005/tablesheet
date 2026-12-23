import type { BeoStatus, DietarySeverity, TimelineOwner } from "@/lib/types";
import {
  CheckCircle2,
  Clock3,
  FileEdit,
  AlertTriangle,
} from "lucide-react";

const STATUS_META: Record<
  BeoStatus,
  { label: string; className: string; dot: string }
> = {
  draft: {
    label: "Draft",
    className: "bg-stone-100 text-stone-700 border-stone-200",
    dot: "bg-stone-400",
  },
  awaiting_client: {
    label: "Awaiting Client",
    className: "bg-amber-50 text-amber-800 border-amber-200",
    dot: "bg-amber-500",
  },
  changes_requested: {
    label: "Changes Requested",
    className: "bg-orange-50 text-orange-800 border-orange-200",
    dot: "bg-orange-500",
  },
  approved_locked: {
    label: "Approved & Locked",
    className: "bg-[#1B4D3E]/10 text-[#1B4D3E] border-[#1B4D3E]/25",
    dot: "bg-[#1B4D3E]",
  },
};

const STATUS_META_DARK: Record<
  BeoStatus,
  { label: string; className: string; dot: string }
> = {
  draft: {
    label: "Draft",
    className: "bg-white/10 text-stone-200 border-white/20",
    dot: "bg-stone-300",
  },
  awaiting_client: {
    label: "Awaiting Client",
    className: "bg-amber-500/20 text-amber-200 border-amber-400/40",
    dot: "bg-amber-400",
  },
  changes_requested: {
    label: "Changes Requested",
    className: "bg-orange-500/20 text-orange-200 border-orange-400/40",
    dot: "bg-orange-400",
  },
  approved_locked: {
    label: "Approved & Locked",
    className: "bg-emerald-500/20 text-emerald-200 border-emerald-400/40",
    dot: "bg-emerald-400",
  },
};

export function StatusBadge({
  status,
  compact = false,
  dark = false,
}: {
  status: BeoStatus;
  compact?: boolean;
  dark?: boolean;
}) {
  const palette = dark ? STATUS_META_DARK : STATUS_META;
  const meta = palette[status] || palette.draft;
  const Icon =
    status === "approved_locked"
      ? CheckCircle2
      : status === "awaiting_client"
        ? Clock3
        : status === "changes_requested"
          ? AlertTriangle
          : FileEdit;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium whitespace-nowrap ${
        compact ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-xs"
      } ${meta.className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{meta.label}</span>
    </span>
  );
}

const SEVERITY_META: Record<
  DietarySeverity,
  { label: string; className: string }
> = {
  allergy_severe: {
    label: "Severe Allergy",
    className: "bg-[#B91C1C]/10 text-[#B91C1C] border-[#B91C1C]/25",
  },
  intolerance: {
    label: "Intolerance",
    className: "bg-amber-50 text-amber-800 border-amber-200",
  },
  preference: {
    label: "Preference",
    className: "bg-stone-100 text-stone-700 border-stone-200",
  },
};

export function SeverityBadge({ severity }: { severity: DietarySeverity }) {
  const meta = SEVERITY_META[severity] || SEVERITY_META.preference;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${meta.className}`}
    >
      {meta.label}
    </span>
  );
}

const OWNER_META: Record<
  TimelineOwner,
  { label: string; className: string }
> = {
  kitchen: {
    label: "Kitchen",
    className: "bg-stone-900 text-white",
  },
  banquet: {
    label: "Banquet",
    className: "bg-[#1B4D3E] text-white",
  },
  bar: {
    label: "Bar",
    className: "bg-amber-800 text-white",
  },
  av: {
    label: "AV",
    className: "bg-slate-700 text-white",
  },
  vendor: {
    label: "Vendor",
    className: "bg-stone-200 text-stone-800",
  },
};

export function OwnerPill({ owner }: { owner: TimelineOwner }) {
  const meta = OWNER_META[owner] || OWNER_META.banquet;
  return (
    <span
      className={`inline-flex items-center rounded px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase ${meta.className}`}
    >
      {meta.label}
    </span>
  );
}
