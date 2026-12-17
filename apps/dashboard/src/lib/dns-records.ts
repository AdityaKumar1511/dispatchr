export interface DnsRecordItem {
  record: "DKIM" | "SPF" | "DMARC";
  type: "CNAME" | "TXT" | "MX";
  name: string;
  value: string;
  ttl: string;
  status: "pending" | "verified" | "failed";
  informational?: boolean;
}

export function buildDomainDnsRecords(
  domainName: string,
  status: "pending" | "verified" | "failed",
  dkimTokens: string[],
  providerName: string,
): DnsRecordItem[] {
  const isSmtp = providerName === "smtp";
  const records: DnsRecordItem[] = [];

  if (dkimTokens.length > 0) {
    for (const token of dkimTokens) {
      records.push({
        record: "DKIM",
        type: "CNAME",
        name: `${token}._domainkey.${domainName}`,
        value: `${token}.dkim.amazonses.com`,
        ttl: "Auto",
        status,
      });
    }
  } else {
    records.push({
      record: "DKIM",
      type: "TXT",
      name: `dispatchr._domainkey.${domainName}`,
      value: isSmtp
        ? "v=DKIM1; k=rsa; p=<managed-by-smtp-relay>"
        : "v=DKIM1; k=rsa; p=<pending-ses-token>",
      ttl: "Auto",
      status,
      informational: isSmtp,
    });
  }

  records.push(
    {
      record: "SPF",
      type: "TXT",
      name: domainName,
      value: isSmtp
        ? "v=spf1 a mx ~all"
        : "v=spf1 include:amazonses.com ~all",
      ttl: "Auto",
      status,
      ...(isSmtp ? { informational: true } : {}),
    },
    {
      record: "DMARC",
      type: "TXT",
      name: `_dmarc.${domainName}`,
      value: `v=DMARC1; p=none; rua=mailto:dmarc@${domainName}`,
      ttl: "Auto",
      status,
      ...(isSmtp ? { informational: true } : {}),
    },
  );

  return records;
}
