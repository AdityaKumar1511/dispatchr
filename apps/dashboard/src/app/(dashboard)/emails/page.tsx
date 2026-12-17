import { EmailsView } from "@/components/emails-view";
import { requireDashboardContext } from "@/lib/session";

export default async function EmailsPage() {
  const ctx = await requireDashboardContext();
  return <EmailsView defaultRecipient={ctx.user.email} />;
}
