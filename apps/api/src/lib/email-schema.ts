import { z } from "zod";

const MAX_RECIPIENTS = 50;
const MAX_BODY_CHARS = 5 * 1024 * 1024; // 5 MB per html/text field
const MAX_TOTAL_ATTACHMENT_CHARS = 40 * 1024 * 1024; // ~30 MB decoded
const MAX_SUBJECT_LENGTH = 998;

const emailCheck = z.string().email();

export interface ParsedMailbox {
  raw: string;
  displayName?: string;
  address: string;
  domain: string;
}

export function parseMailbox(input: string): ParsedMailbox | null {
  const trimmed = input.trim();
  if (!trimmed || /[\r\n]/.test(trimmed)) {
    return null;
  }

  let displayName: string | undefined;
  let address = trimmed;

  const angleMatch = /^(?:"?([^"<>]*?)"?\s*)?<([^<>]+)>$/.exec(trimmed);
  if (angleMatch) {
    displayName = angleMatch[1]?.trim() || undefined;
    address = angleMatch[2]?.trim() ?? "";
  }

  const parsed = emailCheck.safeParse(address);
  if (!parsed.success) {
    return null;
  }

  const normalizedAddress = address.toLowerCase();
  const atIndex = normalizedAddress.lastIndexOf("@");
  if (atIndex <= 0 || atIndex === normalizedAddress.length - 1) {
    return null;
  }

  return {
    raw: trimmed,
    displayName,
    address: normalizedAddress,
    domain: normalizedAddress.slice(atIndex + 1),
  };
}

const mailboxSchema = z
  .string()
  .trim()
  .min(3)
  .max(320)
  .refine((val) => parseMailbox(val) !== null, {
    message: 'Must be a valid email address or "Name <email@domain.com>"',
  });

const mailboxListSchema = z.union([
  mailboxSchema.transform((v) => [v]),
  z.array(mailboxSchema).min(1).max(MAX_RECIPIENTS),
]);

const noNewlines = (val: string) => !/[\r\n]/.test(val);

export const sendEmailSchema = z
  .object({
    from: mailboxSchema,
    to: mailboxListSchema,
    cc: mailboxListSchema.optional(),
    bcc: mailboxListSchema.optional(),
    reply_to: z
      .union([mailboxSchema, z.array(mailboxSchema).min(1).max(10)])
      .optional()
      .transform((val) =>
        val === undefined
          ? undefined
          : Array.isArray(val)
            ? val.join(", ")
            : val,
      ),
    subject: z
      .string()
      .trim()
      .min(1, "Subject is required.")
      .max(MAX_SUBJECT_LENGTH, `Subject cannot exceed ${MAX_SUBJECT_LENGTH} characters.`)
      .refine(noNewlines, "Subject cannot contain newline characters."),
    html: z
      .string()
      .max(MAX_BODY_CHARS, "HTML body exceeds maximum size limit (5 MB).")
      .optional(),
    text: z
      .string()
      .max(MAX_BODY_CHARS, "Text body exceeds maximum size limit (5 MB).")
      .optional(),
    headers: z
      .record(
        z
          .string()
          .min(1)
          .max(128)
          .refine(noNewlines, "Header names cannot contain newlines."),
        z
          .string()
          .max(4096)
          .refine(noNewlines, "Header values cannot contain newlines."),
      )
      .refine((obj) => Object.keys(obj).length <= 50, {
        message: "Cannot include more than 50 custom headers.",
      })
      .optional(),
    tags: z
      .array(
        z.object({
          name: z.string().trim().min(1).max(256),
          value: z.string().trim().min(1).max(256),
        }),
      )
      .max(50, "Cannot include more than 50 tags.")
      .optional(),
    attachments: z
      .array(
        z.object({
          filename: z
            .string()
            .trim()
            .min(1)
            .max(255)
            .refine(noNewlines, "Filename cannot contain newlines."),
          content: z.string().min(1),
          content_type: z
            .string()
            .trim()
            .max(128)
            .refine(noNewlines, "Content-Type cannot contain newlines.")
            .optional(),
        }),
      )
      .max(20, "Cannot include more than 20 attachments.")
      .optional(),
    scheduled_at: z
      .string()
      .trim()
      .refine((val) => !Number.isNaN(Date.parse(val)), {
        message: "scheduled_at must be a valid ISO-8601 datetime string.",
      })
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.html && !data.text) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["html"],
        message: "Either `html` or `text` body must be provided.",
      });
    }

    const totalRecipients =
      data.to.length + (data.cc?.length ?? 0) + (data.bcc?.length ?? 0);
    if (totalRecipients > MAX_RECIPIENTS) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["to"],
        message: `Total recipients across to, cc, and bcc cannot exceed ${MAX_RECIPIENTS}.`,
      });
    }

    if (data.attachments && data.attachments.length > 0) {
      const totalAttachmentChars = data.attachments.reduce(
        (sum, att) => sum + att.content.length,
        0,
      );
      if (totalAttachmentChars > MAX_TOTAL_ATTACHMENT_CHARS) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["attachments"],
          message: "Total attachment payload exceeds size limit.",
        });
      }
    }
  });

export type ValidatedSendEmailInput = z.infer<typeof sendEmailSchema>;

export const listEmailsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
  status: z.enum(["queued", "sent", "delivered", "bounced", "complained", "failed", "suppressed", "canceled", "uncertain"]).optional(),
  scheduled: z.enum(["true", "false"]).optional().transform((v) => v === undefined ? undefined : v === "true"),
  after: z.string().datetime({ offset: true }).optional(),
  before: z.string().datetime({ offset: true }).optional(),
});

