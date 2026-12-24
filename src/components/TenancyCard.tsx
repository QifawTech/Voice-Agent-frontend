import { useState } from "react";
import { Check, Layers, Loader2, Store } from "lucide-react";
import { updateAccount } from "@/api/accounts";
import { TENANCY_CHANGED_EVENT } from "@/hooks/useTenancy";
import type { Account, TenancyType } from "@/types/account";
import Badge from "@/components/shared/Badge";
import { Card, CardBody, CardHeader } from "@/components/shared/Card";
import { cn } from "@/lib/utils";

/**
 * "Does this restaurant setup serve one business or many?"
 *
 * The problem: this used to sit on the Settings page, which every user sees.
 * Someone running only a reminders agent was asked whether they host "many
 * restaurants". The answer only matters to a restaurant: "many" turns on the
 * sub-account list, where each restaurant in a chain gets its own menu and
 * widget. So it now lives with the rest of the restaurant settings.
 */

const OPTIONS = [
  {
    key: "single" as TenancyType,
    icon: Store,
    title: "Single Account",
    body: "One product or application. The voice agent serves your own customers directly.",
    example: "A single restaurant's website",
  },
  {
    key: "multi" as TenancyType,
    icon: Layers,
    title: "Multi Account",
    body: "Your product serves many accounts, each with their own customers and data.",
    example: "A platform hosting many restaurants",
  },
];

function errorText(e: unknown, fallback: string): string {
  const detail = (e as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
  return typeof detail === "string" ? detail : fallback;
}

interface Props {
  account: Account;
  onChanged: (account: Account) => void;
}

export default function TenancyCard({ account, onChanged }: Props) {
  const [saving, setSaving] = useState<TenancyType | null>(null);
  const [status, setStatus] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const current = account.tenancy_type ?? null;

  async function choose(t: TenancyType) {
    if (t === current) return;
    setSaving(t);
    setStatus(null);
    try {
      const updated = await updateAccount(account.id, { tenancy_type: t });
      onChanged(updated);
      // The layout asks this question too (banner and popup); tell it the
      // answer changed so it stops asking without a page reload.
      window.dispatchEvent(new Event(TENANCY_CHANGED_EVENT));
      setStatus({ tone: "ok", text: `Switched to ${t === "multi" ? "Multi" : "Single"} Account.` });
    } catch (e) {
      // The backend refuses multi -> single while sub-accounts are still
      // active, and its message names the count — show it as it is.
      setStatus({ tone: "bad", text: errorText(e, "Couldn't change the tenancy type. Please try again.") });
    } finally {
      setSaving(null);
    }
  }

  return (
    <Card>
      <CardHeader
        title="Tenancy type"
        subtitle="Does this restaurant agent serve one business, or many?"
        action={
          current ? (
            <Badge tone="accent">{current === "multi" ? "Multi account" : "Single account"}</Badge>
          ) : (
            <Badge tone="warning">Not set</Badge>
          )
        }
      />
      <CardBody className="pt-4">
        <div className="grid gap-3 sm:grid-cols-2">
          {OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = current === opt.key;
            const busy = saving === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => choose(opt.key)}
                disabled={saving !== null}
                aria-pressed={active}
                className={cn(
                  "rounded-xl border p-4 text-left transition-all",
                  "disabled:pointer-events-none disabled:opacity-60",
                  active ? "border-accent bg-accent/[0.07]" : "border-border bg-bg/40 hover:border-accent/40",
                )}
              >
                <div className="mb-2.5 flex items-center justify-between">
                  <div
                    className={cn(
                      "flex h-9 w-9 items-center justify-center rounded-lg",
                      active ? "bg-accent/20" : "bg-bg",
                    )}
                  >
                    <Icon size={17} className={active ? "text-accent" : "text-text-dim"} />
                  </div>
                  {busy ? (
                    <Loader2 size={16} className="animate-spin text-accent" />
                  ) : (
                    active && <Check size={16} className="text-accent" />
                  )}
                </div>
                <h3 className="text-sm font-semibold text-text">{opt.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-text-muted">{opt.body}</p>
                <p className="mt-2.5 text-xs text-text-dim">e.g. {opt.example}</p>
              </button>
            );
          })}
        </div>

        {status && (
          <p
            className={cn(
              "mt-4 flex items-center gap-2 rounded-ctl border px-3 py-2 text-sm",
              status.tone === "ok"
                ? "border-success/30 bg-success/10 text-success"
                : "border-danger/30 bg-danger/10 text-danger",
            )}
          >
            {status.tone === "ok" && <Check size={14} className="shrink-0" />}
            {status.text}
          </p>
        )}

        <p className="mt-4 text-xs text-text-dim">
          Switching to Single Account is blocked while you still have active accounts, since their
          widgets would stop working. Deactivate them first.
        </p>
      </CardBody>
    </Card>
  );
}
