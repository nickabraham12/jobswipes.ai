"use client";

import Link from "next/link";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";

/* ---------------------------------------------------------------------------
 * Shared UI primitives for the leadgen.io brand kit (scope Part 2, UI/UX spec).
 * Shape: pill buttons (999px), cards 20–28px radius, 1.5px borders. Touch
 * targets 44px. Headings Bricolage 800, body Instrument Sans, mono Geist.
 * ------------------------------------------------------------------------- */

/** Product name, drawn as the "[APP NAME]" mark in the wireframes. */
export function Brand({ light = false, className = "" }: { light?: boolean; className?: string }) {
  return (
    <span className={`font-display text-[17px] font-extrabold tracking-tight ${light ? "text-white" : "text-ink"} ${className}`}>
      Job Swipe
    </span>
  );
}

/** Pill button (radius 999px). Primary = purple, secondary = white outline. */
export function PillButton({
  children,
  variant = "primary",
  size = "md",
  full,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "mint" | "lavender" | "outline-light";
  size?: "sm" | "md" | "lg";
  full?: boolean;
}) {
  const sizes: Record<string, string> = {
    sm: "min-h-[36px] px-4 text-[13px]",
    md: "min-h-[44px] px-6 text-[15px]",
    lg: "min-h-[52px] px-7 text-base",
  };
  const variants: Record<string, string> = {
    primary: "bg-purple text-white hover:bg-purple-deep",
    secondary: "bg-white text-ink border-[1.5px] border-lav-line hover:border-purple",
    ghost: "bg-transparent text-body hover:text-ink",
    danger: "bg-white text-butter-ink border-[1.5px] border-[#E6CFA3] hover:border-butter-ink",
    mint: "bg-mint text-mint-ink hover:brightness-95",
    lavender: "bg-lavender text-purple hover:bg-lav-line",
    "outline-light": "bg-transparent text-white border-[1.5px] border-white/40 hover:border-white",
  };
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-pill font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${sizes[size]} ${variants[variant]} ${full ? "w-full" : ""} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

/** Link styled as a pill button. */
export function PillLink({
  href,
  children,
  variant = "primary",
  size = "md",
  full,
  className = "",
}: {
  href: string;
  children: ReactNode;
  variant?: "primary" | "secondary" | "ghost" | "mint" | "lavender" | "outline-light";
  size?: "sm" | "md" | "lg";
  full?: boolean;
  className?: string;
}) {
  const sizes: Record<string, string> = {
    sm: "min-h-[36px] px-4 text-[13px]",
    md: "min-h-[44px] px-6 text-[15px]",
    lg: "min-h-[52px] px-7 text-base",
  };
  const variants: Record<string, string> = {
    primary: "bg-purple text-white hover:bg-purple-deep",
    secondary: "bg-white text-ink border-[1.5px] border-lav-line hover:border-purple",
    ghost: "bg-transparent text-body hover:text-ink",
    mint: "bg-mint text-mint-ink hover:brightness-95",
    lavender: "bg-lavender text-purple hover:bg-lav-line",
    "outline-light": "bg-transparent text-white border-[1.5px] border-white/40 hover:border-white",
  };
  return (
    <Link
      href={href}
      className={`inline-flex items-center justify-center gap-2 rounded-pill font-semibold transition ${sizes[size]} ${variants[variant]} ${full ? "w-full" : ""} ${className}`}
    >
      {children}
    </Link>
  );
}

/** Round icon button (deck actions: pass / edit / send). */
export function CircleButton({
  children,
  variant = "secondary",
  size = 56,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary"; size?: number }) {
  const v =
    variant === "primary"
      ? "bg-purple text-white hover:bg-purple-deep shadow-[0_8px_20px_rgba(73,29,119,0.25)]"
      : "bg-white text-ink border-[1.5px] border-line hover:border-purple shadow-[0_6px_16px_rgba(31,22,48,0.08)]";
  return (
    <button
      className={`inline-flex shrink-0 items-center justify-center rounded-full transition disabled:cursor-not-allowed disabled:opacity-40 ${v} ${className}`}
      style={{ width: size, height: size }}
      {...props}
    >
      {children}
    </button>
  );
}

/** Selectable chip (role, filter). Selected = purple fill. */
export function Chip({
  children,
  selected,
  onClick,
  size = "md",
  className = "",
}: {
  children: ReactNode;
  selected?: boolean;
  onClick?: () => void;
  size?: "sm" | "md";
  className?: string;
}) {
  const sz = size === "sm" ? "min-h-[36px] px-3.5 text-[13px]" : "min-h-[44px] px-4 text-[15px]";
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-pill border-[1.5px] font-medium transition ${sz} ${
        selected ? "border-purple bg-purple text-white" : "border-lav-line bg-white text-ink hover:border-purple"
      } ${className}`}
    >
      {children}
    </button>
  );
}

/** Small coloured tag pill (Job post / Funding / Scoop / News, badges). */
export function TagPill({
  children,
  tone = "lavender",
  className = "",
}: {
  children: ReactNode;
  tone?: "purple" | "lavender" | "mint" | "butter" | "line" | "outline";
  className?: string;
}) {
  const tones: Record<string, string> = {
    purple: "bg-purple text-white",
    lavender: "bg-lavender text-purple",
    mint: "bg-mint text-mint-ink",
    butter: "bg-butter text-butter-ink",
    line: "bg-line text-body",
    outline: "bg-white text-ink border-[1.5px] border-lav-line",
  };
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-pill px-3 py-1 text-xs font-semibold ${tones[tone]} ${className}`}>
      {children}
    </span>
  );
}

/** Status pill with the fixed product vocabulary. */
export function StatusPill({ status }: { status: string }) {
  const map: Record<string, { label: string; tone: "lavender" | "mint" | "butter" | "line" }> = {
    sent: { label: "Sent", tone: "lavender" },
    replied: { label: "Replied", tone: "lavender" },
    interested: { label: "Interested", tone: "mint" },
    not_interested: { label: "Not interested", tone: "line" },
    out_of_office: { label: "Out of office", tone: "butter" },
    bounced: { label: "Bounced", tone: "butter" },
  };
  const s = map[status] ?? { label: status, tone: "line" as const };
  return <TagPill tone={s.tone}>{s.label}</TagPill>;
}

/** Card surface (radius 20–28px, 1.5px border). */
export function Card({
  children,
  className = "",
  padded = true,
}: {
  children: ReactNode;
  className?: string;
  padded?: boolean;
}) {
  return (
    <div className={`rounded-card border-[1.5px] border-line bg-white ${padded ? "p-5" : ""} ${className}`}>
      {children}
    </div>
  );
}

/** Uppercase Geist Mono label. */
export function MonoLabel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`label-mono ${className}`}>{children}</span>;
}

/** Section heading in mono caps above a card (Settings, deck panel). */
export function SectionLabel({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-2 flex items-center justify-between px-0.5">
      <span className="label-mono">{children}</span>
      {right ? <span className="label-mono">{right}</span> : null}
    </div>
  );
}

/** Stat tile: mono caps label + large number (campaign counts, company stats). */
export function StatTile({
  label,
  value,
  tone = "white",
  mono = false,
  valueClassName = "",
}: {
  label: ReactNode;
  value: ReactNode;
  tone?: "white" | "paper";
  mono?: boolean;
  valueClassName?: string;
}) {
  return (
    <div className={`rounded-[18px] px-4 py-3 ${tone === "white" ? "border-[1.5px] border-line bg-white" : "bg-paper-2"}`}>
      <div className="label-mono mb-1">{label}</div>
      <div className={`${mono ? "font-mono text-[15px] font-medium" : "font-display text-2xl font-extrabold"} text-ink ${valueClassName}`}>{value}</div>
    </div>
  );
}

/** Compact count tile used inside campaign cards: number then plain label. */
export function CountTile({ value, label }: { value: ReactNode; label: string }) {
  return (
    <div className="rounded-[14px] bg-paper-2 px-3 py-2.5">
      <div className="font-display text-lg font-extrabold leading-none text-ink">{value}</div>
      <div className="mt-1 text-xs text-body">{label}</div>
    </div>
  );
}

/** Placeholder avatar: lavender disc with dashed lav-line ring. */
export function Avatar({
  size = 44,
  children,
  solid = false,
  className = "",
}: {
  size?: number;
  children?: ReactNode;
  solid?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-lavender text-xs font-semibold text-purple ${
        solid ? "" : "border-[1.5px] border-dashed border-lav-line"
      } ${className}`}
      style={{ width: size, height: size }}
      aria-hidden
    >
      {children}
    </span>
  );
}

/** Keyboard key cap (desktop deck hints). */
export function KeyCap({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex min-w-[22px] items-center justify-center rounded-md border-[1.5px] border-line bg-white px-1.5 py-0.5 font-mono text-[11px] text-ink">
      {children}
    </kbd>
  );
}

/** Square purple checkbox (wireframe style). */
export function Checkbox({
  checked,
  onChange,
  label,
  hint,
  className = "",
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: ReactNode;
  hint?: ReactNode;
  className?: string;
}) {
  return (
    <label className={`flex min-h-[44px] cursor-pointer items-center justify-between gap-4 ${className}`}>
      {label ? (
        <span className="min-w-0">
          <span className="block text-[15px] text-ink">{label}</span>
          {hint ? <span className="block text-xs text-body">{hint}</span> : null}
        </span>
      ) : null}
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] border-[1.5px] transition ${
          checked ? "border-purple bg-purple text-white" : "border-lav-line bg-white"
        }`}
      >
        {checked ? (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 6 9 17l-5-5" />
          </svg>
        ) : null}
      </button>
    </label>
  );
}

/** Leading checkbox row (new-campaign "Only companies that…"). */
export function CheckRow({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  children: ReactNode;
}) {
  return (
    <label className="flex min-h-[48px] cursor-pointer items-center gap-3 px-4">
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] border-[1.5px] transition ${
          checked ? "border-purple bg-purple text-white" : "border-lav-line bg-white"
        }`}
      >
        {checked ? (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 6 9 17l-5-5" />
          </svg>
        ) : null}
      </button>
      <span className="text-[15px] text-ink">{children}</span>
    </label>
  );
}

/** Two-way segmented control (Review message: Email | LinkedIn). */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { id: T; label: string; disabled?: boolean }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="grid grid-cols-2 rounded-[16px] bg-lavender p-1">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          disabled={o.disabled}
          onClick={() => onChange(o.id)}
          className={`min-h-[44px] rounded-[12px] text-[15px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
            value === o.id ? "border-[1.5px] border-purple bg-white text-ink" : "text-purple"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Settings-style list row: label, value, chevron. */
export function ListRow({
  label,
  value,
  hint,
  onClick,
  href,
  tone = "ink",
  right,
}: {
  label: ReactNode;
  value?: ReactNode;
  hint?: ReactNode;
  onClick?: () => void;
  href?: string;
  tone?: "ink" | "warn";
  right?: ReactNode;
}) {
  const inner = (
    <>
      <span className={`min-w-0 ${value !== undefined ? "shrink-0" : "flex-1"}`}>
        <span className={`block whitespace-nowrap text-[15px] ${tone === "warn" ? "text-butter-ink" : "text-ink"}`}>{label}</span>
        {hint ? <span className="block text-xs text-body">{hint}</span> : null}
      </span>
      {value !== undefined ? <span className="min-w-0 flex-1 truncate text-right text-[14px] text-body">{value}</span> : null}
      {right !== undefined ? (
        right
      ) : onClick || href ? (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-body">
          <path d="m9 18 6-6-6-6" />
        </svg>
      ) : null}
    </>
  );
  const cls = "flex min-h-[52px] w-full items-center gap-3 px-4 text-left";
  if (href) {
    return (
      <Link href={href} className={cls}>
        {inner}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={cls}>
        {inner}
      </button>
    );
  }
  return <div className={cls}>{inner}</div>;
}

/** Card that stacks ListRows with hairline dividers. */
export function RowCard({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`divide-y divide-line overflow-hidden rounded-card border-[1.5px] border-line bg-white ${className}`}>{children}</div>;
}

/** Small spinner. */
export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 text-body">
      <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-lav-line border-t-purple" />
      {label ? <span className="text-sm">{label}</span> : null}
    </div>
  );
}

export function Field({
  label,
  children,
  hint,
  right,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
  right?: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-center justify-between">
        <span className="text-sm font-semibold text-ink">{label}</span>
        {right}
      </span>
      {children}
      {hint ? <span className="mt-1.5 block text-xs text-body">{hint}</span> : null}
    </label>
  );
}

/** Progress bar (sends today, onboarding). */
export function Progress({ value, max, className = "" }: { value: number; max: number; className?: string }) {
  const pct = Math.min(100, Math.round((value / Math.max(1, max)) * 100));
  return (
    <div className={`h-1.5 w-full overflow-hidden rounded-pill bg-line ${className}`}>
      <div className="h-full rounded-pill bg-purple transition-all" style={{ width: `${pct}%` }} />
    </div>
  );
}

/** "SENDS TODAY  8 / 25" card used in the sidebar and mobile campaigns. */
export function SendsToday({
  sent,
  limit,
  hint,
  className = "",
}: {
  sent: number;
  limit: number;
  hint?: string;
  className?: string;
}) {
  return (
    <div className={`rounded-[18px] border-[1.5px] border-line bg-white px-4 py-3 ${className}`}>
      <div className="mb-2 flex items-center justify-between">
        <span className="label-mono">Sends today</span>
        <span className="font-mono text-[13px] font-medium text-ink">
          {sent} / {limit}
        </span>
      </div>
      <Progress value={sent} max={limit} />
      {hint ? <p className="mt-2 text-[13px] text-body">{hint}</p> : null}
    </div>
  );
}

export type NativeInputProps = InputHTMLAttributes<HTMLInputElement>;
