import { redirect } from "next/navigation";
import { GITHUB_URL } from "@/lib/site";

export default function DocsPage() {
  redirect(`${GITHUB_URL}#readme`);
}
