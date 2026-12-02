"use client";

import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

/** Pill button (radius 999px). Primary = purple, secondary = outline. */
export function PillButton({
  children,
  variant = "primary",
  full,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  full?: boolean;
}) {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-pill px-6 font-semibold min-h-[44px] transition disabled:opacity-40 disabled:cursor-not-allowed";
  const variants: Record<string, string> = {
    primary: "bg-purple text-white hover:bg-purple-deep",
    secondary: "bg-white text-purple border-[1.5px] border-lav-line hover:border-purple",
    ghost: "bg-transparent text-body hover:text-ink",
    danger: "bg-white text-[#8A5A12] border-[1.5px] border-[#E6CFA3] hover:border-[#8A5A12]",
  };
  return (
    <button className={`${base} ${variants[variant]} ${full ? "w-full" : ""} ${className}`} {...props}>
      {children}
    </button>
  );
}

/** Link styled as a pill button. */
export function PillLink({
  href,
  children,
  variant = "primary",
  full,
}: {
  href: string;
  children: ReactNode;
  variant?: "primary" | "secondary" | "ghost";
  full?: boolean;
}) {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-pill px-6 font-semibold min-h-[44px] transition";
  const variants: Record<string, string> = {
    primary: "bg-purple text-white hover:bg-purple-deep",
    secondary: "bg-white text-purple border-[1.5px] border-lav-line hover:border-purple",
    ghost: "bg-transparent text-body hover:text-ink",
  };
  return (
    <Link href={href} className={`${base} ${variants[variant]} ${full ? "w-full" : ""}`}>
      {children}
    </Link>
  );
}

/** Selectable chip (role, filter). */
export function Chip({
  children,
  selected,
  onClick,
}: {
  children: ReactNode;
  selected?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-pill border-[1.5px] px-4 py-2 text-sm font-medium min-h-[44px] transition ${
        selected
          ? "bg-purple text-white border-purple"
          : "bg-white text-body border-lav-line hover:border-purple"
      }`}
    >
      {children}
    </button>
  );
}

/** Status pill with the fixed product vocabulary. */
export function StatusPill({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    sent: { label: "Sent", cls: "bg-lavender text-purple" },
    replied: { label: "Replied", cls: "bg-lavender text-purple" },
    interested: { label: "Interested", cls: "bg-mint text-mint-ink" },
    not_interested: { label: "Not interested", cls: "bg-line text-body" },
    out_of_office: { label: "Out of office", cls: "bg-butter text-butter-ink" },
    bounced: { label: "Bounced", cls: "bg-butter text-butter-ink" },
  };
  const s = map[status] ?? { label: status, cls: "bg-line text-body" };
  return (
    <span className={`inline-flex items-center rounded-pill px-3 py-1 text-xs font-semibold ${s.cls}`}>
      {s.label}
    </span>
  );
}

/** Card surface (radius 20-28px, 1.5px border). */
export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-card border-[1.5px] border-line bg-white p-5 ${className}`}>
      {children}
    </div>
  );
}

export function MonoLabel({ children }: { children: ReactNode }) {
  return <span className="label-mono">{children}</span>;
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
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-ink">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-body">{hint}</span> : null}
    </label>
  );
}
