import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";

export type ResendErrorName =
  | "missing_api_key"
  | "invalid_api_key"
  | "restricted_api_key"
  | "validation_error"
  | "invalid_from_address"
  | "not_found"
  | "invalid_idempotency_key"
  | "method_not_allowed"
  | "application_error"
  | "rate_limit_exceeded"
  | "email_not_cancelable";

export interface ResendErrorPayload {
  statusCode: number;
  message: string;
  name: ResendErrorName;
}

export class ApiError extends Error {
  public readonly statusCode: ContentfulStatusCode;
  public readonly errorName: ResendErrorName;

  constructor(
    statusCode: ContentfulStatusCode,
    errorName: ResendErrorName,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.errorName = errorName;
  }
}

export function jsonError(
  c: Context,
  statusCode: ContentfulStatusCode,
  name: ResendErrorName,
  message: string,
) {
  const payload: ResendErrorPayload = {
    statusCode,
    message,
    name,
  };
  return c.json(payload, statusCode);
}
