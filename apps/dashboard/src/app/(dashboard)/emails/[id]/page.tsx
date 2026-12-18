import { EmailDetailView } from "@/components/email-detail-view";
import { requireDashboardContext } from "@/lib/session";

export default async function EmailDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireDashboardContext();
  const { id } = await params;
  return <EmailDetailView id={id} />;
}
