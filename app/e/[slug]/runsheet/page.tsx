import { notFound } from "next/navigation";
import { getEventByIdOrSlug } from "@/lib/store";
import { RunsheetClient } from "@/components/RunsheetClient";

export const dynamic = "force-dynamic";

export default async function KitchenRunsheetPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const event = await getEventByIdOrSlug(slug);
  if (!event) notFound();

  return <RunsheetClient event={event} />;
}
