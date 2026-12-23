"use client";

import Link from "next/link";
import { useState } from "react";
import { Plug, UtensilsCrossed, ArrowLeft } from "lucide-react";
import { McpConnectModal } from "./McpConnectModal";

export function TopNav({
  backHref,
  backLabel,
  storageMode,
}: {
  backHref?: string;
  backLabel?: string;
  storageMode?: "supabase" | "local_file";
}) {
  const [mcpOpen, setMcpOpen] = useState(false);

  return (
    <>
      <header className="no-print sticky top-0 z-40 border-b border-[#E7E5E4] bg-[#FAF9F7]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="flex items-center gap-2.5 text-[#141413] transition hover:opacity-80"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#141413] text-white">
                <UtensilsCrossed className="h-4 w-4" />
              </div>
              <div className="flex flex-col leading-none">
                <span className="font-display text-lg font-medium tracking-tight">
                  TableSheet
                </span>
                <span className="text-[10px] font-medium tracking-wider text-stone-500 uppercase">
                  Event Operations
                </span>
              </div>
            </Link>

            {backHref && (
              <>
                <span className="hidden h-5 w-px bg-[#E7E5E4] sm:inline-block" />
                <Link
                  href={backHref}
                  className="hidden items-center gap-1.5 text-sm font-medium text-stone-600 transition hover:text-[#141413] sm:inline-flex"
                >
                  <ArrowLeft className="h-4 w-4" />
                  {backLabel || "All Events"}
                </Link>
              </>
            )}
          </div>

          <div className="flex items-center gap-3">
            {storageMode && (
              <span
                className="hidden items-center gap-1.5 rounded-full border border-[#E7E5E4] bg-white px-2.5 py-1 text-[11px] font-medium text-stone-600 md:inline-flex"
                title="Zero AI inside this app — pure operational persistence"
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    storageMode === "supabase" ? "bg-[#1B4D3E]" : "bg-amber-500"
                  }`}
                />
                {storageMode === "supabase" ? "Postgres Live" : "Local Store"}
              </span>
            )}
            <button
              onClick={() => setMcpOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-[#1B4D3E]/25 bg-[#1B4D3E] px-3.5 py-2 text-xs font-medium text-white shadow-xs transition hover:bg-[#153d31] sm:text-sm"
            >
              <Plug className="h-3.5 w-3.5" />
              <span>Connect Claude MCP</span>
            </button>
          </div>
        </div>
      </header>

      <McpConnectModal open={mcpOpen} onClose={() => setMcpOpen(false)} />
    </>
  );
}
