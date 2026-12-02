"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, postJson, patchJson, del } from "@/lib/client/api";
import { Spinner, SectionLabel, RowCard, ListRow, Checkbox, PillButton } from "@/components/ui";

const DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const TONES = ["Direct", "Warm", "Formal"];

/** M14 / D7 · Settings: mono section labels over grouped white list rows. */
export default function SettingsPage() {
  const router = useRouter();
  const [me, setMe] = useState<any>(null);
  const [sheet, setSheet] = useState<null | "limit" | "hours" | "tone" | "roles" | "wins">(null);

  async function load() {
    setMe(await api("/api/me"));
  }
  useEffect(() => {
    load().catch(() => setMe(false));
  }, []);

  if (me === null) return <Spinner label="Loading settings" />;
  if (!me) return <p className="text-body">Could not load settings.</p>;

  const p = me.profile ?? {};
  const hours = p.sending_hours ?? { days: [1, 2, 3, 4, 5], start: "08:00", end: "18:00" };

  async function patchSettings(body: any) {
    await patchJson("/api/settings", body);
    load();
  }
  async function patchProfile(body: any) {
    await patchJson("/api/profile", body);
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

  const connected = me.emailAccount && me.emailAccount.status === "running";
  const providerName = me.emailAccount?.provider === "OUTLOOK" ? "Outlook" : "Gmail";
  const hoursLabel = `${daysLabel(hours.days)}, ${hm(hours.start)}–${hm(hours.end)}`;

  const inbox = (
    <section>
      <SectionLabel>Connected inbox</SectionLabel>
      <RowCard>
        {connected ? (
          <>
            <ListRow label={providerName} value={`${me.emailAccount.email} · Connected`} onClick={reconnect} />
            <ListRow label="Disconnect inbox" tone="warn" onClick={disconnect} />
          </>
        ) : (
          <ListRow label="Connect inbox" value="Gmail or Outlook" onClick={reconnect} />
        )}
      </RowCard>
    </section>
  );

  const profile = (
    <section>
      <SectionLabel>Your profile</SectionLabel>
      <RowCard>
        <ListRow label="Default roles" value={p.default_roles?.length ? p.default_roles.join(", ") : "None yet"} onClick={() => setSheet("roles")} />
        <ListRow label="Best wins" value={`${p.wins?.length ?? 0} added`} onClick={() => setSheet("wins")} />
        <ListRow label="LinkedIn profile" value={p.profile_review ? "Reviewed" : p.linkedin_url ? "Added" : "Not added"} href="/onboarding/linkedin" />
        <ListRow label="Resume" value={p.resume_path ? p.resume_path.split("/").pop() : "None"} href="/onboarding/email" />
        <ListRow label="Message tone" value={cap(p.tone ?? "direct")} onClick={() => setSheet("tone")} />
      </RowCard>
    </section>
  );

  const sending = (
    <section>
      <SectionLabel>Sending</SectionLabel>
      <RowCard>
        <ListRow label="Daily send limit" value={`${p.daily_send_limit ?? 25} / day`} onClick={() => setSheet("limit")} />
        <ListRow label="Sending hours" value={hoursLabel} onClick={() => setSheet("hours")} />
        <div className="px-4 py-2">
          <Checkbox label="Attach my resume" hint="Added to every email by default" checked={!!p.attach_resume} onChange={(b) => patchSettings({ attach_resume: b })} />
        </div>
      </RowCard>
    </section>
  );

  const notifications = (
    <section>
      <SectionLabel>Notifications</SectionLabel>
      <RowCard>
        <div className="px-4 py-2">
          <Checkbox label="Email me when someone replies" hint="Out-of-office auto-replies are skipped" checked={!!p.notify_on_reply} onChange={(b) => patchSettings({ notify_on_reply: b })} />
        </div>
        <div className="px-4 py-2">
          <Checkbox label="Weekly new-roles digest" hint="When campaigns pull in new jobs" checked={!!p.weekly_digest} onChange={(b) => patchSettings({ weekly_digest: b })} />
        </div>
      </RowCard>
    </section>
  );

  const account = (
    <section>
      <SectionLabel>Account</SectionLabel>
      <RowCard>
        <ListRow label="Name" value={me.user?.name || me.user?.email} />
        <ListRow label="Export my data" onClick={exportData} />
        <ListRow label="Log out" onClick={logout} />
        <ListRow label="Delete account" tone="warn" onClick={deleteAccount} />
      </RowCard>
    </section>
  );

  return (
    <div>
      <h1 className="mb-4 font-display text-[30px] font-extrabold text-ink md:text-[28px]">Settings</h1>
      <div className="flex flex-col gap-6 md:grid md:grid-cols-2 md:items-start md:gap-x-5 md:gap-y-6">
        <div className="flex flex-col gap-6">
          {inbox}
          {profile}
        </div>
        <div className="flex flex-col gap-6">
          {sending}
          {notifications}
          {account}
        </div>
      </div>

      {sheet ? (
        <Sheet title={sheetTitle(sheet)} onClose={() => setSheet(null)}>
          {sheet === "limit" ? (
            <LimitEditor value={p.daily_send_limit ?? 25} onSave={(v) => patchSettings({ daily_send_limit: v }).then(() => setSheet(null))} />
          ) : sheet === "hours" ? (
            <HoursEditor value={hours} onSave={(v) => patchSettings({ sending_hours: v }).then(() => setSheet(null))} />
          ) : sheet === "tone" ? (
            <div className="flex flex-col gap-2">
              {TONES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => patchProfile({ tone: t.toLowerCase() }).then(() => setSheet(null))}
                  className={`flex min-h-[52px] items-center justify-between rounded-[16px] border-[1.5px] px-4 text-[15px] font-semibold ${
                    (p.tone ?? "direct") === t.toLowerCase() ? "border-purple bg-lavender text-purple" : "border-line bg-white text-ink"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          ) : sheet === "roles" ? (
            <ListEditor
              items={p.default_roles ?? []}
              placeholder="e.g. Director of Marketing"
              onSave={(items) => patchProfile({ default_roles: items }).then(() => setSheet(null))}
            />
          ) : (
            <ListEditor items={p.wins ?? []} placeholder="What you did, the number, and where" onSave={(items) => patchProfile({ wins: items }).then(() => setSheet(null))} />
          )}
        </Sheet>
      ) : null}
    </div>
  );
}

function sheetTitle(s: string) {
  return { limit: "Daily send limit", hours: "Sending hours", tone: "Message tone", roles: "Default roles", wins: "Best wins" }[s] ?? "";
}
function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function hm(t: string) {
  const [h] = t.split(":").map(Number);
  if (Number.isNaN(h)) return t;
  return `${h % 12 || 12}${h < 12 ? "am" : "pm"}`;
}
function daysLabel(days: number[]) {
  const s = [...days].sort().join(",");
  if (s === "1,2,3,4,5") return "Weekdays";
  if (s === "0,1,2,3,4,5,6") return "Every day";
  return days.map((d) => DAY[d]).join(" ");
}

/** Bottom sheet (mobile) / centred dialog (desktop). */
function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 md:items-center" onClick={onClose}>
      <div className="w-full max-w-[480px] rounded-t-[26px] bg-paper p-5 pb-[max(20px,env(safe-area-inset-bottom))] md:rounded-[26px]" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-[20px] font-extrabold text-ink">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="inline-flex h-11 w-11 items-center justify-center text-ink">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function LimitEditor({ value, onSave }: { value: number; onSave: (v: number) => void }) {
  const [v, setV] = useState(value);
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <span className="font-mono text-[28px] font-medium text-ink">{v}</span>
        <span className="text-[13px] text-body">emails / day</span>
      </div>
      <input type="range" min={5} max={50} value={v} onChange={(e) => setV(Number(e.target.value))} className="w-full accent-purple" />
      <p className="mt-2 text-[13px] text-body">Between 5 and 50. 25 keeps you safely inside Gmail&apos;s limits.</p>
      <PillButton full size="lg" className="mt-5" onClick={() => onSave(v)}>
        Save
      </PillButton>
    </div>
  );
}

function HoursEditor({ value, onSave }: { value: { days: number[]; start: string; end: string; tz?: string }; onSave: (v: any) => void }) {
  const [days, setDays] = useState<number[]>(value.days ?? [1, 2, 3, 4, 5]);
  const [start, setStart] = useState(value.start ?? "08:00");
  const [end, setEnd] = useState(value.end ?? "18:00");
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        {DAY.map((d, i) => (
          <button
            key={d}
            type="button"
            onClick={() => setDays((ds) => (ds.includes(i) ? ds.filter((x) => x !== i) : [...ds, i]))}
            className={`min-h-[40px] rounded-pill border-[1.5px] px-3.5 text-[13px] font-semibold ${days.includes(i) ? "border-purple bg-purple text-white" : "border-lav-line bg-white text-ink"}`}
          >
            {d}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold text-ink">Start</span>
          <input type="time" value={start} onChange={(e) => setStart(e.target.value)} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold text-ink">End</span>
          <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
        </label>
      </div>
      <PillButton full size="lg" className="mt-5" onClick={() => onSave({ days: [...days].sort(), start, end, tz: value.tz ?? Intl.DateTimeFormat().resolvedOptions().timeZone })}>
        Save
      </PillButton>
    </div>
  );
}

function ListEditor({ items, placeholder, onSave }: { items: string[]; placeholder: string; onSave: (items: string[]) => void }) {
  const [list, setList] = useState<string[]>([0, 1, 2].map((i) => items[i] ?? ""));
  return (
    <div>
      <div className="flex flex-col gap-2">
        {list.map((v, i) => (
          <input key={i} value={v} placeholder={i === 0 ? placeholder : "Optional"} onChange={(e) => setList((l) => l.map((x, j) => (j === i ? e.target.value : x)))} />
        ))}
      </div>
      <PillButton full size="lg" className="mt-5" onClick={() => onSave(list.map((s) => s.trim()).filter(Boolean))}>
        Save
      </PillButton>
    </div>
  );
}
