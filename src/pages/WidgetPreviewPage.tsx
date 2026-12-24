import { useState, useEffect, useMemo, useCallback } from "react";
import { Check, Copy, Loader2, Mic, Volume2 } from "lucide-react";
import { useAuthStore } from "@/stores/authStore";
import { getAccount, getEmbedCode, listAccounts, listSubTenants } from "@/api/accounts";
import { API_BASE_URL } from "@/lib/constants";
import type { Account, SubTenant } from "@/types/account";
import PageHeader from "@/components/shared/PageHeader";

// Preview the embeddable voice widget in its three looks, pick one, choose the
// voice, and copy a <script> tag carrying this account's real credentials.
//
// Each preview runs in its own <iframe>: the widget is a single-instance IIFE
// (module-level state, fixed-position nodes, one window.QifawVoice), so three
// copies on one page would fight. An iframe boxes each off, and the fixed
// launcher it draws stays inside that box.

type Variant = "1" | "2" | "3";
type Gender = "female" | "male";

const VARIANTS: { id: Variant; title: string; blurb: string }[] = [
  { id: "1", title: "Full call screen", blurb: "A floating phone button opens a full-screen call — avatar, timer, live transcript, mute and hang-up." },
  { id: "2", title: "Card + pill", blurb: "An 'Order by talking' invitation card, then a slim bottom bar while the call runs. The page stays readable behind it." },
  { id: "3", title: "Side avatar", blurb: "A floating avatar at the edge of the page that visibly reacts while it listens and speaks." },
];

// The frontend talks to the API through a proxy in dev (API_BASE_URL === ""),
// but an iframe loading the widget needs an ABSOLUTE host. Fall back to the
// local backend port when nothing is configured; always editable below.
function defaultHost(): string {
  const configured = (API_BASE_URL || "").replace(/\/$/, "");
  if (configured) return configured;
  return `${window.location.protocol}//${window.location.hostname}:8001`;
}

function toWs(host: string): string {
  return host.replace(/^http/, "ws").replace(/\/$/, "");
}

export default function WidgetPreviewPage() {
  const user = useAuthStore((s) => s.user);

  const [account, setAccount] = useState<Account | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [subTenants, setSubTenants] = useState<SubTenant[]>([]);
  const [subTenant, setSubTenant] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // super_admin has no account_id of their own, so let them pick one.
  const [accountOptions, setAccountOptions] = useState<Account[]>([]);
  const [accountId, setAccountId] = useState<string>("");

  const [host, setHost] = useState(defaultHost());
  const [gender, setGender] = useState<Gender>("female");
  const [selected, setSelected] = useState<Variant>("1");
  const [copied, setCopied] = useState(false);

  // Resolve which account to preview: the admin's own, or a chosen one.
  useEffect(() => {
    if (user?.account_id) {
      setAccountId(user.account_id);
      return;
    }
    // super_admin: load the list and default to the first.
    listAccounts(1, 100)
      .then((res) => {
        setAccountOptions(res.accounts ?? []);
        setAccountId((cur) => cur || res.accounts?.[0]?.id || "");
        if (!res.accounts?.length) setLoading(false);
      })
      .catch(() => {
        setError("Could not load accounts.");
        setLoading(false);
      });
  }, [user?.account_id]);

  // Load the selected account's details, embed key and sub-tenants.
  useEffect(() => {
    if (!accountId) return;
    let cancelled = false;
    setLoading(true);
    setError("");

    // Sub-tenants are asked for only once the account says it can have any.
    // A single-business account always answered 409 here: caught, so nothing
    // broke, but it left a red error in the console on every visit.
    getAccount(accountId)
      .then((t) =>
        Promise.all([
          t,
          getEmbedCode(accountId).catch(() => null),
          t.tenancy_type === "multi"
            ? listSubTenants(accountId).catch(() => null)
            : Promise.resolve(null),
        ]),
      )
      .then(([t, embed, subs]) => {
        if (cancelled) return;
        setAccount(t);
        setApiKey(embed?.api_key || t.widget_api_key || "");
        const list = (subs?.sub_tenants ?? []).filter((s) => s.slug);
        setSubTenants(list);
        setSubTenant((cur) => cur || list[0]?.slug || "");
      })
      .catch(() => {
        if (!cancelled) setError("Could not load this account's widget details.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [accountId]);

  const isMultiAccount = account?.tenancy_type === "multi";
  // The slug the widget identifies with: a multi-tenant account must send one
  // of its sub-tenant slugs; a single-account account uses its own slug.
  const effectiveSlug = isMultiAccount ? subTenant : account?.slug || "";
  const restaurantName = isMultiAccount
    ? subTenants.find((s) => s.slug === subTenant)?.name || account?.name || "the restaurant"
    : account?.name || "the restaurant";

  const widgetUrl = `${host.replace(/\/$/, "")}/widget.js`;
  const wsHost = toWs(host);

  const attrs = useCallback(
    (variant: Variant): Array<[string, string]> => {
      const a: Array<[string, string]> = [
        ["data-tenant-id", accountId],
        ["data-api-key", apiKey],
        ["data-sub-tenant-id", effectiveSlug],
        ["data-restaurant-name", restaurantName],
        ["data-ws-host", wsHost],
        ["data-language", "en"],
        ["data-voice-gender", gender],
        ["data-variant", variant],
      ];
      return a;
    },
    [accountId, apiKey, effectiveSlug, restaurantName, wsHost, gender],
  );

  const snippet = useMemo(() => {
    const lines = attrs(selected).map(([k, v]) => `  ${k}="${v}"`);
    return `<script src="${widgetUrl}"\n${lines.join("\n")}></script>`;
  }, [attrs, selected, widgetUrl]);

  function frameDoc(variant: Variant): string {
    const attrStr = attrs(variant)
      .map(([k, v]) => `${k}="${String(v).replace(/"/g, "&quot;")}"`)
      .join(" ");
    return `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;height:100%;font-family:Inter,system-ui,sans-serif}
body{background:linear-gradient(135deg,#f8fafc,#eef2f7);display:grid;place-items:center;color:#9aa4b2}
.h{font-size:13px;text-align:center;padding:0 16px}</style></head>
<body><div class="h">Tap the widget to try a live call</div>
<script src="${widgetUrl}" ${attrStr}></scr` + `ipt></body></html>`;
  }

  async function copySnippet() {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked — the code is selectable */
    }
  }

  const ready = Boolean(accountId && apiKey && effectiveSlug && host);

  return (
    <div>
      <PageHeader
        title="Widget Preview"
        subtitle="See the three widget looks, choose a voice, and copy the code for your website."
      />

      {/* Controls */}
      <div className="mb-6 flex flex-wrap items-center gap-4">
        {/* super_admin account picker */}
        {!user?.account_id && accountOptions.length > 0 && (
          <label className="flex items-center gap-2 text-sm">
            <span className="text-text-muted">Account</span>
            <select
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className="h-9 rounded-lg border border-border bg-bg-card px-3 text-sm"
            >
              {accountOptions.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </label>
        )}

        {isMultiAccount && subTenants.length > 0 && (
          <label className="flex items-center gap-2 text-sm">
            <span className="text-text-muted">Restaurant</span>
            <select
              value={subTenant}
              onChange={(e) => setSubTenant(e.target.value)}
              className="h-9 rounded-lg border border-border bg-bg-card px-3 text-sm"
            >
              {subTenants.map((s) => (
                <option key={s.id} value={s.slug}>{s.name}</option>
              ))}
            </select>
          </label>
        )}

        <label className="flex items-center gap-2 text-sm">
          <span className="flex items-center gap-1.5 text-text-muted"><Volume2 size={15} /> Voice</span>
          <div className="inline-flex rounded-full border border-border bg-bg-card p-1">
            {(["female", "male"] as Gender[]).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGender(g)}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold capitalize transition-colors ${
                  gender === g ? "bg-accent text-on-accent" : "text-text-muted hover:text-text"
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </label>

        <label className="flex items-center gap-2 text-sm">
          <span className="text-text-muted">Host</span>
          <input
            value={host}
            onChange={(e) => setHost(e.target.value)}
            spellCheck={false}
            className="h-9 w-64 rounded-lg border border-border bg-bg-card px-3 font-mono text-xs"
          />
        </label>
      </div>

      {error && (
        <div className="mb-6 rounded-lg border border-danger/30 bg-danger/10 p-3 text-sm text-danger">{error}</div>
      )}

      {loading ? (
        <div className="grid place-items-center py-24 text-text-dim">
          <Loader2 className="animate-spin" />
        </div>
      ) : (
        <>
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {VARIANTS.map((v) => {
              const isSel = selected === v.id;
              return (
                <div
                  key={v.id}
                  className={`flex flex-col overflow-hidden rounded-2xl border bg-bg-card transition-shadow ${
                    isSel ? "border-accent shadow-lg shadow-accent/10" : "border-border"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 p-4">
                    <div>
                      <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                        <Mic size={14} /> {v.title}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-text-muted">{v.blurb}</p>
                    </div>
                    {isSel && (
                      <span className="flex shrink-0 items-center gap-1 rounded-full bg-accent/15 px-2 py-0.5 text-xs font-semibold text-accent">
                        <Check size={12} /> Selected
                      </span>
                    )}
                  </div>

                  <div className="h-80 border-t border-border bg-bg">
                    {ready ? (
                      <iframe
                        key={`${v.id}-${gender}-${effectiveSlug}-${host}`}
                        title={`${v.title} preview`}
                        srcDoc={frameDoc(v.id)}
                        className="h-full w-full"
                        allow="microphone"
                      />
                    ) : (
                      <div className="grid h-full place-items-center px-6 text-center text-xs text-text-dim">
                        Missing account id, API key, or restaurant slug — preview unavailable.
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelected(v.id)}
                    disabled={isSel}
                    className={`m-4 rounded-xl py-2.5 text-sm font-semibold transition-colors ${
                      isSel
                        ? "cursor-default bg-bg text-text-dim"
                        : "bg-accent text-on-accent hover:bg-accent-hover"
                    }`}
                  >
                    {isSel ? "Selected" : "Select this version"}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Copyable snippet */}
          <div className="mt-8 rounded-2xl border border-border bg-bg-card p-5">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold">Your embed code</h2>
                <p className="mt-0.5 text-xs text-text-muted">
                  Paste this before <code className="text-accent">&lt;/body&gt;</code> on your website.
                  It reflects the selected version ({VARIANTS.find((x) => x.id === selected)?.title}) and the {gender} voice.
                </p>
              </div>
              <button
                type="button"
                onClick={copySnippet}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-on-accent hover:bg-accent-hover"
              >
                {copied ? <Check size={15} /> : <Copy size={15} />}
                {copied ? "Copied" : "Copy code"}
              </button>
            </div>
            <pre className="overflow-x-auto rounded-xl bg-bg border border-border p-4 text-xs font-mono text-text-muted">
              {snippet}
            </pre>
          </div>
        </>
      )}
    </div>
  );
}
