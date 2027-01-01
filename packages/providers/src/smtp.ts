import { Readable } from "node:stream";
import nodemailer, { type Transporter } from "nodemailer";
import { buildRawMimeMessage, extractEmailAddress } from "./mime.js";
import type {
  DnsRecord,
  DomainStatus,
  EmailProvider,
  SendEmailInput,
} from "./types.js";

const DEFINITIVE_REJECTION_CODES = new Set([
  "EAUTH",
  "EDNS",
  "EENVELOPE",
  "EMESSAGE",
  "ENOAUTH",
  "EPROTOCOL",
]);

export class SmtpAmbiguousError extends Error {
  public readonly phase = "data" as const;
  public readonly code: string | undefined;
  public readonly messageId: string | undefined;

  constructor(
    message: string,
    opts?: { code?: string; messageId?: string; cause?: unknown },
  ) {
    super(message, opts?.cause ? { cause: opts.cause } : undefined);
    this.name = "SmtpAmbiguousError";
    this.code = opts?.code;
    this.messageId = opts?.messageId;
  }
}

export function isAmbiguousSmtpError(err: unknown, dataStarted: boolean): boolean {
  if (!dataStarted || !err || typeof err !== "object") {
    return false;
  }

  const smtpErr = err as { code?: unknown; responseCode?: unknown };
  if (typeof smtpErr.responseCode === "number" && smtpErr.responseCode >= 400) {
    return false;
  }
  if (typeof smtpErr.code === "string" && DEFINITIVE_REJECTION_CODES.has(smtpErr.code)) {
    return false;
  }

  return true;
}

export interface SmtpProviderConfig {
  host?: string;
  port?: number;
  user?: string;
  pass?: string;
  secure?: boolean;
  servername?: string;
}

export class SmtpProvider implements EmailProvider {
  public readonly name = "smtp";
  private readonly transporter: Transporter;

  constructor(config: SmtpProviderConfig = {}) {
    const host = config.host ?? (process.env.SMTP_HOST || "localhost");
    const port =
      config.port ?? (Number(process.env.SMTP_PORT ?? 1025) || 1025);
    const user = config.user ?? (process.env.SMTP_USER || undefined);
    const pass = config.pass ?? (process.env.SMTP_PASS || undefined);
    const secure =
      config.secure ?? process.env.SMTP_SECURE === "true";

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
      ...(config.servername ? { tls: { servername: config.servername } } : {}),
      ...(user ? { auth: { user, pass: pass ?? "" } } : {}),
    });
  }

  async verify(): Promise<void> {
    await this.transporter.verify();
  }

  async send(msg: SendEmailInput): Promise<{ providerId: string }> {
    const raw = msg.raw ?? (await buildRawMimeMessage(msg));
    const recipients = [
      ...msg.to,
      ...(msg.cc ?? []),
      ...(msg.bcc ?? []),
    ].map(extractEmailAddress);

    let dataStarted = false;
    let pushed = false;
    const trackedStream = new Readable({
      read() {
        dataStarted = true;
        if (!pushed) {
          pushed = true;
          this.push(raw);
          this.push(null);
        }
      },
    });

    try {
      const info = await this.transporter.sendMail({
        envelope: {
          from: extractEmailAddress(msg.from),
          to: recipients,
        },
        raw: trackedStream,
      });

      return {
        providerId: info.messageId || msg.messageId || "",
      };
    } catch (err) {
      if (isAmbiguousSmtpError(err, dataStarted)) {
        const baseMessage = err instanceof Error ? err.message : String(err);
        const code =
          err && typeof err === "object" && "code" in err && typeof err.code === "string"
            ? err.code
            : undefined;
        throw new SmtpAmbiguousError(
          `SMTP connection interrupted after DATA started (${baseMessage}). The relay may have accepted this message; verify relay logs using Message-ID before resending.`,
          { code, messageId: msg.messageId, cause: err },
        );
      }
      throw err;
    }
  }

  async createDomain(_name: string): Promise<DnsRecord[]> {
    return [];
  }

  async getDomainStatus(_name: string): Promise<DomainStatus> {
    return "verified";
  }

  close(): void {
    this.transporter.close();
  }
}
