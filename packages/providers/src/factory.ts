import { SmtpProvider } from "./smtp.js";
import type { EmailProvider } from "./types.js";

export type ProviderType = "smtp";

export function createEmailProvider(
  provider: string = process.env.PROVIDER ?? "smtp",
): EmailProvider {
  switch (provider.trim().toLowerCase()) {
    case "smtp":
      return new SmtpProvider();
    default:
      throw new Error(
        `Unsupported PROVIDER "${provider}". Expected "smtp".`,
      );
  }
}
