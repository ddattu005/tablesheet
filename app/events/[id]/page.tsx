import { notFound } from "next/navigation";
import {
  getEventByIdOrSlug,
  getEventRevisions,
  getStorageMode,
} from "@/lib/store";
import { TopNav } from "@/components/TopNav";
import { BeoEditorClient } from "@/components/BeoEditorClient";

export const dynamic = "force-dynamic";

export default async function EventEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const event = await getEventByIdOrSlug(id);
  if (!event) notFound();
  const revisions = await getEventRevisions(event.id);
  const storageMode = getStorageMode();

  return (
    <div className="min-h-screen bg-[#FAF9F7]">
      <TopNav backHref="/" backLabel="All Events" storageMode={storageMode} />
      <BeoEditorClient initialEvent={event} initialRevisions={revisions} />
    </div>
  );
}
