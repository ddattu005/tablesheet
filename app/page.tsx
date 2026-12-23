import { listEvents, getStorageMode } from "@/lib/store";
import { TopNav } from "@/components/TopNav";
import { DashboardClient } from "@/components/DashboardClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const events = await listEvents();
  const storageMode = getStorageMode();

  return (
    <div className="min-h-screen bg-[#FAF9F7]">
      <TopNav storageMode={storageMode} />
      <DashboardClient initialEvents={events} />
      <footer className="mx-auto mt-12 max-w-7xl border-t border-[#E7E5E4] px-4 py-6 text-center text-xs text-stone-500 sm:px-6 lg:px-8">
        TableSheet — Zero-AI operational hospitality software. Intelligence runs in your existing Claude account via remote MCP.
      </footer>
    </div>
  );
}
