"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, postJson, patchJson, del } from "@/lib/client/api";
import { PillButton, Card, Field, Spinner, StatusPill } from "@/components/ui";

export default function SettingsPage() {
  const router = useRouter();
  const [me, setMe] = useState<any>(null);
  const [saved, setSaved] = useState<string | null>(null);

  async function load() {
    const d = await api("/api/me");
    setMe(d);
  }
  useEffect(() => {
    load().catch(() => setMe(false));
  }, []);

  if (me === null) return <Spinner label="Loading settings" />;
  if (!me) return <p className="text-body">Could not load settings.</p>;

  const p = me.profile;

  async function patch(body: any) {
    await patchJson("/api/settings", body);
    setSaved("Saved");
    setTimeout(() => setSaved(null), 1500);
    load();
  }
  async function reconnect() {
    const { url } = await postJson<{ url: string }>("/api/email/connect?reconnect=1", {});
    window.location.href = url;
  }
  async function disconnect() {
    if (!confirm("Disconnect your inbox? Sending will pause. Past conversations stay readable.")) return;
    await del("/api/email");
    load();
  }
  async function logout() {
    await postJson("/api/auth/logout");
    router.push("/login");
    router.refresh();
  }
  async function deleteAccount() {
    const typed = prompt('Type "delete" to permanently remove your account and all data.');
    if (typed !== "delete") return;
    await del("/api/account");
    router.push("/login");
    router.refresh();
  }
  async function exportData() {
    const data = await postJson("/api/account/export");
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "job-swipe-export.json";
    a.click();
  }

  return (
    <div className="max-w-2xl">
      <header className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl">Settings</h1>
        {saved ? <span className="text-sm text-mint-ink">{saved}</span> : null}
      </header>

      <Section title="Inbox">
        {me.emailAccount && me.emailAccount.status === "running" ? (
          <div className="flex items-center justify-between">
            <div>
              <div className="font-semibold text-ink">{me.emailAccount.email}</div>
              <div className="text-sm text-body">{me.emailAccount.provider}</div>
            </div>
            <div className="flex items-center gap-2">
              <StatusPill status="interested" />
              <PillButton variant="secondary" onClick={reconnect}>
                Reconnect
              </PillButton>
              <PillButton variant="danger" onClick={disconnect}>
                Disconnect
              </PillButton>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between">
            <span className="text-body">No inbox connected.</span>
            <PillButton onClick={reconnect}>Connect inbox</PillButton>
          </div>
        )}
      </Section>

      <Section title="Sending">
        <Field label={`Daily send limit: ${p?.daily_send_limit ?? 25}`} hint="Between 5 and 50. 25 keeps you safely inside Gmail's limits.">
          <input
            type="range"
            min={5}
            max={50}
            defaultValue={p?.daily_send_limit ?? 25}
            onChange={(e) => patch({ daily_send_limit: Number(e.target.value) })}
          />
        </Field>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Field label="Start">
            <input
              type="time"
              defaultValue={p?.sending_hours?.start ?? "08:00"}
              onChange={(e) => patch({ sending_hours: { ...p.sending_hours, start: e.target.value } })}
            />
          </Field>
          <Field label="End">
            <input
              type="time"
              defaultValue={p?.sending_hours?.end ?? "18:00"}
              onChange={(e) => patch({ sending_hours: { ...p.sending_hours, end: e.target.value } })}
            />
          </Field>
        </div>
        <Toggle label="Attach resume to sends" value={p?.attach_resume} onChange={(b) => patch({ attach_resume: b })} />
      </Section>

      <Section title="Notifications">
        <Toggle label="Email me on each real reply" value={p?.notify_on_reply} onChange={(b) => patch({ notify_on_reply: b })} />
        <div className="my-3 h-px bg-line" />
        <Toggle label="Monday digest of new roles" value={p?.weekly_digest} onChange={(b) => patch({ weekly_digest: b })} />
      </Section>

      <Section title="Account">
        <div className="flex flex-wrap gap-3">
          <PillButton variant="secondary" onClick={exportData}>
            Export my data
          </PillButton>
          <PillButton variant="ghost" onClick={logout}>
            Log out
          </PillButton>
          <PillButton variant="danger" onClick={deleteAccount}>
            Delete account
          </PillButton>
        </div>
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-5">
      <h2 className="mb-2 text-lg">{title}</h2>
      <Card>{children}</Card>
    </div>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (b: boolean) => void }) {
  return (
    <label className="mt-3 flex cursor-pointer items-center justify-between">
      <span className="font-semibold text-ink">{label}</span>
      <button
        type="button"
        onClick={() => onChange(!value)}
        className={`relative h-7 w-12 rounded-pill transition ${value ? "bg-purple" : "bg-line"}`}
        aria-pressed={value}
      >
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition ${value ? "left-6" : "left-1"}`} />
      </button>
    </label>
  );
}
