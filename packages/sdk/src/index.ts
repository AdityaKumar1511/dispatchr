export interface DispatchrOptions {
  baseUrl?: string;
  fetch?: typeof fetch;
}

export interface AttachmentPayload {
  filename: string;
  content: string;
  content_type?: string;
}

export interface TagPayload {
  name: string;
  value: string;
}

export interface SendEmailPayload {
  from: string;
  to: string | string[];
  subject: string;
  html?: string;
  text?: string;
  cc?: string | string[];
  bcc?: string | string[];
  reply_to?: string;
  headers?: Record<string, string>;
  tags?: TagPayload[];
  attachments?: AttachmentPayload[];
  scheduled_at?: string;
}

export interface SendEmailOptions {
  idempotencyKey?: string;
}

export interface SendEmailResponse {
  id: string;
}

export interface DomainRecord {
  object?: "domain";
  id: string;
  name: string;
  status: "pending" | "verified" | "failed";
  region: string;
  track_opens?: boolean;
  track_clicks?: boolean;
  dkim_tokens: string[];
  verification_token: string | null;
  verified_at: string | null;
  created_at?: string;
}

export interface UpdateDomainPayload {
  track_opens?: boolean;
  track_clicks?: boolean;
}

export interface DeleteDomainResponse {
  object: "domain";
  id: string;
  deleted: boolean;
}

export class DispatchrError extends Error {
  public readonly statusCode: number;
  public readonly body: unknown;

  constructor(message: string, statusCode: number, body?: unknown) {
    super(message);
    this.name = "DispatchrError";
    this.statusCode = statusCode;
    this.body = body;
  }
}

export class Dispatchr {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;

  public readonly emails: {
    send: (
      payload: SendEmailPayload,
      options?: SendEmailOptions,
    ) => Promise<SendEmailResponse>;
    get: (id: string) => Promise<Record<string, unknown>>;
    cancel: (id: string) => Promise<Record<string, unknown>>;
  };

  public readonly domains: {
    create: (payload: {
      name: string;
      region?: string;
    }) => Promise<DomainRecord>;
    get: (id: string) => Promise<DomainRecord>;
    list: () => Promise<{ data: DomainRecord[] }>;
    update: (id: string, payload: UpdateDomainPayload) => Promise<DomainRecord>;
    verify: (id: string) => Promise<DomainRecord>;
    delete: (id: string) => Promise<DeleteDomainResponse>;
  };

  constructor(apiKey: string, options: DispatchrOptions = {}) {
    if (!apiKey) {
      throw new Error("Dispatchr API key is required.");
    }
    this.apiKey = apiKey;
    this.baseUrl = (options.baseUrl ?? "http://localhost:3001").replace(
      /\/+$/,
      "",
    );
    this.fetchImpl = options.fetch ?? globalThis.fetch;

    this.emails = {
      send: (payload, sendOptions) =>
        this.request<SendEmailResponse>("/emails", {
          method: "POST",
          body: JSON.stringify(payload),
          headers: sendOptions?.idempotencyKey
            ? { "Idempotency-Key": sendOptions.idempotencyKey }
            : undefined,
        }),
      get: (id) =>
        this.request<Record<string, unknown>>(
          `/emails/${encodeURIComponent(id)}`,
          {
            method: "GET",
          },
        ),
      cancel: (id) =>
        this.request<Record<string, unknown>>(
          `/emails/${encodeURIComponent(id)}/cancel`,
          {
            method: "POST",
          },
        ),
    };

    this.domains = {
      create: (payload) =>
        this.request<DomainRecord>("/domains", {
          method: "POST",
          body: JSON.stringify(payload),
        }),
      get: (id) =>
        this.request<DomainRecord>(`/domains/${encodeURIComponent(id)}`, {
          method: "GET",
        }),
      list: () =>
        this.request<{ data: DomainRecord[] }>("/domains", {
          method: "GET",
        }),
      update: (id, payload) =>
        this.request<DomainRecord>(`/domains/${encodeURIComponent(id)}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        }),
      verify: (id) =>
        this.request<DomainRecord>(
          `/domains/${encodeURIComponent(id)}/verify`,
          {
            method: "POST",
          },
        ),
      delete: (id) =>
        this.request<DeleteDomainResponse>(
          `/domains/${encodeURIComponent(id)}`,
          {
            method: "DELETE",
          },
        ),
    };
  }

  private async request<T>(
    path: string,
    init: RequestInit & { headers?: Record<string, string> },
  ): Promise<T> {
    const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
        ...init.headers,
      },
    });

    const text = await response.text();
    let parsed: unknown = undefined;
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = text;
      }
    }

    if (!response.ok) {
      const message =
        typeof parsed === "object" &&
        parsed !== null &&
        "message" in parsed &&
        typeof (parsed as { message: unknown }).message === "string"
          ? (parsed as { message: string }).message
          : `Request failed with status ${response.status}`;
      throw new DispatchrError(message, response.status, parsed);
    }

    return parsed as T;
  }
}
