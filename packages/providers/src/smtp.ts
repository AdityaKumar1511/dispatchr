import nodemailer, { type Transporter } from "nodemailer";
import { buildRawMimeMessage, extractEmailAddress } from "./mime.js";
import type {
  DnsRecord,
  DomainStatus,
  EmailProvider,
  SendEmailInput,
} from "./types.js";

export interface SmtpProviderConfig {
  host?: string;
  port?: number;
  user?: string;
  pass?: string;
  secure?: boolean;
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

    const info = await this.transporter.sendMail({
      envelope: {
        from: extractEmailAddress(msg.from),
        to: recipients,
      },
      raw,
    });

    return {
      providerId: info.messageId,
    };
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
