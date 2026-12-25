"use client";

import { Plus, Trash2, Users } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";

interface MemberRow {
  id: string;
  userId: string;
  role: "owner" | "admin" | "member";
  email: string;
  name: string;
  createdAt: string;
}

export function TeamMembersCard() {
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [currentRole, setCurrentRole] = useState<string>("member");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"member" | "admin">("member");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/dashboard/members", { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as { currentRole: string; data: MemberRow[] };
      setCurrentRole(json.currentRole);
      setMembers(json.data);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const canManage = currentRole === "owner" || currentRole === "admin";

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    setAdding(true);
    setError(null);
    try {
      const res = await fetch("/api/dashboard/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), role }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || `Failed (HTTP ${res.status})`);
        return;
      }
      setEmail("");
      setRole("member");
      await load();
    } finally {
      setAdding(false);
    }
  }

  async function handleRemove(id: string) {
    const res = await fetch(`/api/dashboard/members?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setMembers((prev) => prev.filter((m) => m.id !== id));
    }
  }

  return (
    <section className="surface-card">
      <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-3">
        <div>
          <h2 className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--text)]">
            <Users className="h-3.5 w-3.5 text-[var(--text-muted)]" />
            Team members
          </h2>
          <p className="text-[11px] text-[var(--text-muted)]">
            Share access to this workspace across registered Dispatchr accounts.
          </p>
        </div>
        <span className="ui-count-pill">{members.length}</span>
      </div>

      <div className="divide-y divide-[var(--border)]">
        {members.map((m) => (
          <div key={m.id} className="flex items-center justify-between gap-3 px-5 py-2.5">
            <div className="min-w-0">
              <div className="truncate text-[12.5px] font-medium text-[var(--text)]">{m.name}</div>
              <div className="truncate font-mono text-[11px] text-[var(--text-muted)]">{m.email}</div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="rounded-full bg-[var(--panel)] px-2 py-0.5 text-[10.5px] font-medium capitalize text-[var(--text-soft)]">
                {m.role}
              </span>
              {canManage && m.role !== "owner" ? (
                <button
                  type="button"
                  onClick={() => void handleRemove(m.id)}
                  className="ui-btn-danger h-7 px-2"
                  title="Remove member"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              ) : null}
            </div>
          </div>
        ))}
      </div>

      {canManage ? (
        <form onSubmit={handleAdd} className="space-y-2.5 border-t border-[var(--border)] px-5 py-3.5">
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="teammate@example.com"
              className="ui-input flex-1"
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as "member" | "admin")}
              className="ui-input sm:w-[120px]"
            >
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
            <button type="submit" disabled={adding} className="ui-btn-primary">
              <Plus className="h-3.5 w-3.5" />
              {adding ? "Adding..." : "Add member"}
            </button>
          </div>
          {error ? (
            <div className="rounded-[9px] border border-[rgba(209,67,67,0.25)] bg-[rgba(209,67,67,0.08)] px-3 py-1.5 text-[12px] text-[#8e2828]">
              {error}
            </div>
          ) : null}
        </form>
      ) : null}
    </section>
  );
}
