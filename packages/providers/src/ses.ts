import {
  CreateEmailIdentityCommand,
  GetEmailIdentityCommand,
  SESv2Client,
  SendEmailCommand,
} from "@aws-sdk/client-sesv2";
import { buildRawMimeMessage } from "./mime.js";
import type {
  CreateDomainResult,
  DnsRecord,
  DomainStatusResult,
  EmailProvider,
  SendEmailInput,
  SendEmailResult,
} from "./types.js";

export interface SesProviderConfig {
  region?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  configurationSetName?: string;
}

function buildDkimRecords(domain: string, tokens: string[]): DnsRecord[] {
  return tokens.map((token) => ({
    type: "CNAME",
    name: `${token}._domainkey.${domain}`,
    value: `${token}.dkim.amazonses.com`,
  }));
}

function mapVerificationStatus(
  status?: string,
  verifiedForSending?: boolean,
): "pending" | "verified" | "failed" {
  if (verifiedForSending || status === "SUCCESS") {
    return "verified";
  }
  if (status === "FAILED" || status === "TEMPORARY_FAILURE") {
    return "failed";
  }
  return "pending";
}

export class SesProvider implements EmailProvider {
  public readonly name = "ses";
  private readonly client: SESv2Client;
  private readonly configurationSetName?: string;

  constructor(config: SesProviderConfig = {}) {
    const region = config.region ?? process.env.AWS_REGION ?? "us-east-1";
    const accessKeyId =
      config.accessKeyId ?? process.env.AWS_ACCESS_KEY_ID ?? undefined;
    const secretAccessKey =
      config.secretAccessKey ?? process.env.AWS_SECRET_ACCESS_KEY ?? undefined;

    this.configurationSetName =
      config.configurationSetName ??
      (process.env.SES_CONFIGURATION_SET || undefined);

    this.client = new SESv2Client({
      region,
      ...(accessKeyId && secretAccessKey
        ? { credentials: { accessKeyId, secretAccessKey } }
        : {}),
    });
  }

  async send(input: SendEmailInput): Promise<SendEmailResult> {
    const rawMessage = await buildRawMimeMessage(input);

    const command = new SendEmailCommand({
      FromEmailAddress: input.from,
      Destination: {
        ToAddresses: input.to,
        CcAddresses: input.cc,
        BccAddresses: input.bcc,
      },
      Content: {
        Raw: {
          Data: rawMessage,
        },
      },
      EmailTags: input.tags?.map((tag) => ({
        Name: tag.name,
        Value: tag.value,
      })),
      ...(this.configurationSetName
        ? { ConfigurationSetName: this.configurationSetName }
        : {}),
    });

    const response = await this.client.send(command);

    if (!response.MessageId) {
      throw new Error("SESv2 SendEmail did not return a MessageId.");
    }

    return { providerId: response.MessageId };
  }

  async createDomain(domain: string): Promise<CreateDomainResult> {
    const command = new CreateEmailIdentityCommand({
      EmailIdentity: domain,
      ...(this.configurationSetName
        ? { ConfigurationSetName: this.configurationSetName }
        : {}),
    });

    const response = await this.client.send(command);
    const dkimTokens = response.DkimAttributes?.Tokens ?? [];
    const status = mapVerificationStatus(
      response.DkimAttributes?.Status,
      response.VerifiedForSendingStatus,
    );

    return {
      domain,
      status,
      dkimTokens,
      records: buildDkimRecords(domain, dkimTokens),
    };
  }

  async getDomainStatus(domain: string): Promise<DomainStatusResult> {
    const command = new GetEmailIdentityCommand({
      EmailIdentity: domain,
    });

    const response = await this.client.send(command);
    const dkimTokens = response.DkimAttributes?.Tokens ?? [];
    const status = mapVerificationStatus(
      response.DkimAttributes?.Status,
      response.VerifiedForSendingStatus,
    );

    return {
      domain,
      status,
      dkimTokens,
      records: buildDkimRecords(domain, dkimTokens),
      verifiedAt: status === "verified" ? new Date() : null,
    };
  }
}
