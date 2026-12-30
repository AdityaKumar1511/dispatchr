export interface EmailAttachment {
  filename: string;
  content: Buffer | string;
  contentType?: string;
}

export interface EmailTag {
  name: string;
  value: string;
}

export interface SendEmailInput {
  from: string;
  to: string[];
  cc?: string[];
  bcc?: string[];
  replyTo?: string;
  subject: string;
  html?: string;
  text?: string;
  headers?: Record<string, string>;
  tags?: EmailTag[];
  attachments?: EmailAttachment[];
  messageId?: string;
  raw?: Buffer;
}

export interface SendEmailResult {
  providerId: string;
}

export interface DnsRecord {
  type: "CNAME" | "TXT" | "MX";
  name: string;
  value: string;
  ttl?: string;
}

export type DomainStatus = "pending" | "verified" | "failed";

export interface EmailProvider {
  readonly name: string;
  send(msg: SendEmailInput): Promise<{ providerId: string }>;
  createDomain(name: string): Promise<DnsRecord[]>;
  getDomainStatus(name: string): Promise<DomainStatus>;
}
