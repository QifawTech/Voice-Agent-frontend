import { Info } from "lucide-react";
import SegmentedControl from "@/components/shared/SegmentedControl";
import type { DataScope } from "@/types/sales";

/**
 * Shared pieces for the sales dashboards (Overview, Leads, Campaigns).
 *
 * The problem DataScopeToggle solves: an owner tries Test chat ten times and
 * the Leads page says "10 leads". None of those were customers. So every
 * dashboard shows real customers by default, and Test chat only when asked,
 * on its own and labelled. The two are never added together.
 */

export function pct(v: number | null | undefined) {
  return v === null || v === undefined ? "—" : `${Math.round(v * 1000) / 10}%`;
}

/** "3 exact · 2 likely": a reply WhatsApp tied to the message, and one we worked out. */
export function replyWords(exact: number, inferred: number) {
  return `${exact} exact · ${inferred} likely`;
}

export function Tile({ label, value, hint, def }: { label: string; value: string | number; hint?: string; def?: string }) {
  return (
    <div className="rounded-ctl border border-border bg-bg-card px-3.5 py-3" title={def}>
      <p className="flex items-center gap-1 text-xs text-text-dim">
        {label} {def && <Info size={11} aria-label={def} />}
      </p>
      <p className="mt-1 text-xl font-semibold text-text">{value}</p>
      {hint && <p className="text-xs text-text-dim">{hint}</p>}
    </div>
  );
}

export function DataScopeToggle({ value, onChange }: { value: DataScope; onChange: (v: DataScope) => void }) {
  return (
    <SegmentedControl<DataScope>
      aria-label="Whose numbers"
      value={value}
      onChange={onChange}
      options={[
        { value: "real", label: "Real customers" },
        { value: "test", label: "Test chat" },
      ]}
    />
  );
}

/** Shown above Test chat numbers so they are never mistaken for customers. */
export function TestDataBanner({ scope, note }: { scope: DataScope; note?: string }) {
  if (scope !== "test") return null;
  return (
    <p className="rounded-ctl border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-warning">
      {note || "Test chat only. These are practice chats, not customers."}
    </p>
  );
}
