"use client";

import Link from "next/link";
import { useState } from "react";
import { Plug, UtensilsCrossed, ArrowLeft } from "lucide-react";
import { McpConnectModal } from "./McpConnectModal";

export function TopNav({
  backHref,
  backLabel,
}: {
  backHref?: string;
  backLabel?: string;
  storageMode?: "supabase" | "local_file";
}) {
  const [mcpOpen, setMcpOpen] = useState(false);

  return (
    <>
      <header className="no-print sticky top-0 z-40 border-b border-black/[0.08] bg-[#FAF8F4]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="flex items-center gap-2.5 text-[#141413] transition hover:opacity-80"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#111110] text-white">
                <UtensilsCrossed className="h-4 w-4" />
              </div>
              <div className="flex flex-col leading-none">
                <span className="font-display text-lg font-medium tracking-tight">
                  TableSheet
                </span>
                <span className="text-[11px] text-stone-500">
                  Event operations
                </span>
              </div>
            </Link>

            {backHref && (
              <>
                <span className="hidden h-5 w-px bg-black/[0.08] sm:inline-block" />
                <Link
                  href={backHref}
                  className="hidden items-center gap-1.5 text-sm font-medium text-stone-600 transition hover:text-[#141413] sm:inline-flex"
                >
                  <ArrowLeft className="h-4 w-4" />
                  {backLabel || "All events"}
                </Link>
              </>
            )}
          </div>

          <button
            onClick={() => setMcpOpen(true)}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-black/[0.12] bg-white px-4 py-2 text-xs font-medium text-[#141413] hover:bg-stone-50 sm:text-sm"
          >
            <Plug className="h-3.5 w-3.5" />
            <span>Connect Claude MCP</span>
          </button>
        </div>
      </header>

      <McpConnectModal open={mcpOpen} onClose={() => setMcpOpen(false)} />
    </>
  );
}
