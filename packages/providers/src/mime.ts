import MailComposer from "nodemailer/lib/mail-composer/index.js";
import type { SendEmailInput } from "./types.js";

export function extractEmailAddress(mailbox: string): string {
  const trimmed = mailbox.trim();
  const angleMatch = /<([^<>]+)>/.exec(trimmed);
  if (angleMatch?.[1]) {
    return angleMatch[1].trim().toLowerCase();
  }
  return trimmed.toLowerCase();
}

export async function buildRawMimeMessage(
  input: SendEmailInput,
): Promise<Buffer> {
  const composer = new MailComposer({
    from: input.from,
    to: input.to,
    cc: input.cc,
    bcc: input.bcc,
    replyTo: input.replyTo,
    subject: input.subject,
    html: input.html,
    text: input.text,
    headers: input.headers,
    attachments: input.attachments?.map((att) => ({
      filename: att.filename,
      content:
        typeof att.content === "string"
          ? Buffer.from(att.content, "base64")
          : att.content,
      contentType: att.contentType,
    })),
  });

  return composer.compile().build();
}
