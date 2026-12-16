import type {
  DnsRecord,
  DomainStatus,
  EmailProvider,
  SendEmailInput,
} from "./types.js";

export class SesProvider implements EmailProvider {
  public readonly name = "ses";

  async send(_msg: SendEmailInput): Promise<{ providerId: string }> {
    throw new Error("not implemented yet");
  }

  async createDomain(_name: string): Promise<DnsRecord[]> {
    throw new Error("not implemented yet");
  }

  async getDomainStatus(_name: string): Promise<DomainStatus> {
    throw new Error("not implemented yet");
  }
}
