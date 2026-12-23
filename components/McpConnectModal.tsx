"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Plug, Sparkles, X, Terminal, ArrowRight } from "lucide-react";

const DEMO_PROMPT = `Create a live Banquet Event Order in TableSheet from this messy client email thread:

From: Elena Morales <elena@northstarlabs.example>
Subject: Q1 Leadership Dinner — Jan 16, 2027

Hi! Locking in the Private Conservatory in Hyderabad for ~150 guests (5:30 PM cocktails, 6:30 PM speeches, 7:00 PM plated dinner, wrapping by 10:30 PM).
Currency: INR (Indian Rupees).
Setup: 15 rounds of 10 + west stage with 1 podium mic, 2 wireless handhelds, and slide deck projector.
Menu options to let us pick:
- 3-Course Autumn Tasting (₹2,800/guest, selected)
- 4-Course Chef Reserve Upgrade (₹3,800/guest, optional)
- Craft Cocktails & Reserve Wine Bar (₹1,800/guest, selected)
- Zero-Proof Botanical Pairing (₹900/guest, optional)
- Late-Night Espresso & Tartlets (₹500/guest, optional)

Dietary notes from RSVP sheet so far:
- 2 severe peanut allergies (anaphylactic — Table 2 & Table 8)
- 4 celiac / strict gluten-free guests
- 14 vegan guests

Also lay out the room as 15 round tables of 10, a stage on the west wall, a bar and an AV booth, and flag the peanut-allergy tables.

Please return the live Client Portal link and Kitchen Run-Sheet link!`;

const TOOLS = [
  {
    name: "create_event_beo",
    desc: "Turns messy inquiry threads into a live BEO + client & kitchen links",
  },
  {
    name: "patch_event_beo",
    desc: "Updates allergies, headcount, menu, or ripple-shifts timeline cues (bumps version)",
  },
  {
    name: "set_floor_plan",
    desc: "Places tables, stage, bar & AV booth; reprices rentals, checks seats & flags allergy tables",
  },
  {
    name: "list_event_beos",
    desc: "Lists all upcoming events, statuses, guest counts, and allergy counts",
  },
  {
    name: "get_event_beo",
    desc: "Reads full BEO details, client selections, notes, and approval status",
  },
  {
    name: "get_kitchen_changes",
    desc: "Summarizes latest version diffs and severe allergy alerts for the kitchen",
  },
];

export function McpConnectModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [mcpUrl, setMcpUrl] = useState("/api/mcp");
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setMcpUrl(`${window.location.origin}/api/mcp`);
    }
  }, []);

  if (!open) return null;

  async function copy(text: string, type: "url" | "prompt") {
    try {
      await navigator.clipboard.writeText(text);
      if (type === "url") {
        setCopiedUrl(true);
        setTimeout(() => setCopiedUrl(false), 1800);
      } else {
        setCopiedPrompt(true);
        setTimeout(() => setCopiedPrompt(false), 1800);
      }
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E7E5E4] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-[#E7E5E4] px-6 py-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1B4D3E]/10 text-[#1B4D3E]">
              <Plug className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-medium text-[#141413]">
                Connect Claude via Remote MCP
              </h2>
              <p className="mt-0.5 text-sm text-stone-600">
                Your Claude account handles reading messy emails. TableSheet stores, calculates, and stays live with zero AI inside.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6 p-6">
          {/* Endpoint URL */}
          <div>
            <label className="text-xs font-semibold tracking-wider text-stone-500 uppercase">
              Your Live Streamable HTTP MCP URL
            </label>
            <div className="mt-2 flex items-center gap-2 rounded-xl border border-[#E7E5E4] bg-[#FAF9F7] p-2">
              <code className="flex-1 truncate px-2 font-mono text-sm text-[#141413]">
                {mcpUrl}
              </code>
              <button
                onClick={() => copy(mcpUrl, "url")}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#1B4D3E] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-[#153d31]"
              >
                {copiedUrl ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy URL
                  </>
                )}
              </button>
            </div>
          </div>

          {/* 3-Step Setup */}
          <div className="rounded-xl border border-[#E7E5E4] bg-[#FAF9F7]/70 p-4">
            <h3 className="text-sm font-semibold text-[#141413]">
              3-Step Connection in claude.ai
            </h3>
            <ol className="mt-3 space-y-2 text-sm text-stone-700">
              <li className="flex items-start gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#141413] text-[11px] font-semibold text-white">
                  1
                </span>
                <span>
                  Open <strong>claude.ai</strong> <ArrowRight className="inline h-3.5 w-3.5 text-stone-400" /> <strong>Settings</strong> <ArrowRight className="inline h-3.5 w-3.5 text-stone-400" /> <strong>Connectors</strong>.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#141413] text-[11px] font-semibold text-white">
                  2
                </span>
                <span>
                  Click <strong>Add custom connector</strong>, name it <strong>TableSheet</strong>, and paste the MCP URL above (no login/key required for demo).
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#141413] text-[11px] font-semibold text-white">
                  3
                </span>
                <span>
                  Start a new chat, enable the <strong>TableSheet</strong> connector, and paste the sample email prompt below.
                </span>
              </li>
            </ol>
          </div>

          {/* Sample Prompt */}
          <div>
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-stone-500 uppercase">
                <Sparkles className="h-3.5 w-3.5 text-amber-700" />
                Ready-to-Paste Demo Prompt
              </label>
              <button
                onClick={() => copy(DEMO_PROMPT, "prompt")}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1B4D3E] hover:underline"
              >
                {copiedPrompt ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Copied prompt
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy prompt
                  </>
                )}
              </button>
            </div>
            <pre className="mt-2 max-h-40 overflow-y-auto rounded-xl border border-[#E7E5E4] bg-stone-950 p-3.5 font-mono text-xs leading-relaxed whitespace-pre-wrap text-stone-200">
              {DEMO_PROMPT}
            </pre>
          </div>

          {/* Available Tools */}
          <div>
            <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-stone-500 uppercase">
              <Terminal className="h-3.5 w-3.5" />
              Exposed MCP Tools ({TOOLS.length})
            </h3>
            <div className="mt-2 divide-y divide-[#E7E5E4] rounded-xl border border-[#E7E5E4]">
              {TOOLS.map((t) => (
                <div
                  key={t.name}
                  className="flex flex-col gap-0.5 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                >
                  <code className="font-mono text-xs font-semibold text-[#1B4D3E]">
                    {t.name}
                  </code>
                  <span className="text-xs text-stone-600 sm:text-right">
                    {t.desc}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
