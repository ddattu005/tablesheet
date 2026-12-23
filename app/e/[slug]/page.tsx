import { notFound } from "next/navigation";
import { getEventByIdOrSlug } from "@/lib/store";
import { ClientPortalClient } from "@/components/ClientPortalClient";

export const dynamic = "force-dynamic";

export default async function ClientPortalPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const event = await getEventByIdOrSlug(slug);
  if (!event) notFound();

  return <ClientPortalClient initialEvent={event} />;
}
