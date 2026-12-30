ALTER TYPE "email_status" ADD VALUE IF NOT EXISTS 'uncertain';

ALTER TABLE "emails" ADD COLUMN IF NOT EXISTS "message_id" text;
