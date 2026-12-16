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

export interface CreateDomainResult {
  domain: string;
  status: "pending" | "verified" | "failed";
  dkimTokens: string[];
  records: DnsRecord[];
}

export interface DomainStatusResult {
  domain: string;
  status: "pending" | "verified" | "failed";
  dkimTokens: string[];
  records: DnsRecord[];
  verifiedAt: Date | null;
}

export interface EmailProvider {
  readonly name: string;
  send(input: SendEmailInput): Promise<SendEmailResult>;
  createDomain(domain: string): Promise<CreateDomainResult>;
  getDomainStatus(domain: string): Promise<DomainStatusResult>;
}
