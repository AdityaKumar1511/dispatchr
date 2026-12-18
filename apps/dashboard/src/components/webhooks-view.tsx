"use client";

import { Plus, Webhook } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Modal } from "./modal";

const EVENT_OPTIONS = [
  "email.sent",
  "email.delivered",
  "email.bounced",
  "email.complained",
  "email.failed",
];

export function WebhooksView() {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set(["email.delivered", "email.bounced"]));
  const [notice, setNotice] = useState<string | null>(null);

  function toggleEvent(ev: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(ev)) next.delete(ev);
      else next.add(ev);
      return next;
    });
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    // No webhooks API/data logic exists in this app; keep this visual-only.
    setNotice("Webhook endpoints are not configured in this workspace yet. This dialog is UI-only and does not save changes.");
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-[20px] font-semibold tracking-[-0.01em] text-[var(--text)]">Webhooks</h1>
          <p className="mt-1 text-[13px] text-[var(--text-muted)]">
            Receive HTTP callbacks when email events occur.
          </p>
        </div>
        <button type="button" onClick={() => { setNotice(null); setOpen(true); }} className="ui-btn-primary">
          <Plus className="h-3.5 w-3.5" />
          Add endpoint
        </button>
      </div>

      <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[var(--border)] text-[12px] text-[var(--text-muted)]">
                <th className="px-4 py-3 font-medium">Endpoint</th>
                <th className="px-4 py-3 font-medium">Events</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Created</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td colSpan={4} className="px-4 py-16 text-center">
                  <div className="mx-auto max-w-sm">
                    <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--panel)]">
                      <Webhook className="h-4 w-4 text-[var(--text-muted)]" />
                    </div>
                    <p className="text-[13px] font-medium text-[var(--text)]">No webhooks</p>
                    <p className="mt-1 text-[13px] text-[var(--text-muted)]">Add an endpoint to receive email event notifications.</p>
                    <button type="button" onClick={() => { setNotice(null); setOpen(true); }} className="ui-btn-primary mt-4">
                      <Plus className="h-3.5 w-3.5" />
                      Add endpoint
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Add endpoint"
        description="Configure a URL to receive webhook events."
        wide
        footer={
          <>
            <button type="button" onClick={() => setOpen(false)} className="ui-btn-secondary">Cancel</button>
            <button type="submit" form="add-webhook-form" className="ui-btn-primary">Add endpoint</button>
          </>
        }
      >
        <form id="add-webhook-form" onSubmit={onSubmit} className="space-y-4">
          <div>
            <label htmlFor="webhook-url" className="ui-label">Endpoint URL</label>
            <input
              id="webhook-url"
              type="url"
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com/webhooks/dispatchr"
              className="ui-input font-mono text-[12px]"
              autoFocus
            />
          </div>
          <div>
            <label htmlFor="webhook-description" className="ui-label">Description <span className="font-normal text-[var(--text-muted)]">(optional)</span></label>
            <input
              id="webhook-description"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Production webhook"
              className="ui-input"
            />
          </div>
          <div>
            <div className="ui-label">Events</div>
            <div className="space-y-2 rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] p-3">
              {EVENT_OPTIONS.map((ev) => (
                <label key={ev} className="flex items-center gap-2.5 text-[13px] text-[var(--text)]">
                  <input
                    type="checkbox"
                    checked={selected.has(ev)}
                    onChange={() => toggleEvent(ev)}
                    className="h-3.5 w-3.5 rounded border-[var(--border)] bg-[var(--bg)] accent-[#ededed]"
                  />
                  <span className="font-mono text-[12px] text-[var(--text-muted)]">{ev}</span>
                </label>
              ))}
            </div>
          </div>
          {notice ? (
            <div className="rounded-md border border-[rgba(229,162,61,0.28)] bg-[rgba(229,162,61,0.08)] px-3 py-2 text-[13px] text-[#e7bf74]">
              {notice}
            </div>
          ) : null}
        </form>
      </Modal>
    </div>
  );
}
