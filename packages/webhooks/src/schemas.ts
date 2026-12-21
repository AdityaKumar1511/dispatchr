import { z } from "zod";
import { SUPPORTED_WEBHOOK_EVENTS } from "./constants.js";

export const webhookUrlSchema = z
  .string()
  .trim()
  .min(1, "url is required.")
  .max(2048, "url must be at most 2048 characters.")
  .url("url must be a valid absolute URL.");

export const webhookEventsSchema = z
  .array(z.enum(SUPPORTED_WEBHOOK_EVENTS))
  .min(1, "At least one event is required.")
  .max(SUPPORTED_WEBHOOK_EVENTS.length, "Too many events.");

export const createWebhookEndpointSchema = z.object({
  url: webhookUrlSchema,
  events: webhookEventsSchema,
  active: z.boolean().default(true),
});

export const updateWebhookEndpointSchema = z
  .object({
    url: webhookUrlSchema.optional(),
    events: webhookEventsSchema.optional(),
    active: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided.",
  });

export type CreateWebhookEndpointInput = z.infer<
  typeof createWebhookEndpointSchema
>;
export type UpdateWebhookEndpointInput = z.infer<
  typeof updateWebhookEndpointSchema
>;
