import { SesProvider } from "./ses.js";
import { SmtpProvider } from "./smtp.js";
import type { EmailProvider } from "./types.js";

export type ProviderType = "smtp" | "ses";

export function createEmailProvider(
  provider: string = process.env.PROVIDER ?? "smtp",
): EmailProvider {
  switch (provider.trim().toLowerCase()) {
    case "smtp":
      return new SmtpProvider();
    case "ses":
      return new SesProvider();
    default:
      throw new Error(
        `Unsupported PROVIDER "${provider}". Expected "smtp" or "ses".`,
      );
  }
}
