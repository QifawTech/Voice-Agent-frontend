import { useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { CheckCircle2, MessageSquarePlus, Plus, Save, Star, Trash2, X } from "lucide-react";
import PageHeader from "@/components/shared/PageHeader";
import Button from "@/components/shared/Button";
import Field from "@/components/shared/Field";
import { Card, CardHeader } from "@/components/shared/Card";
import EmptyState from "@/components/shared/EmptyState";
import LoadingSpinner from "@/components/shared/LoadingSpinner";
import WhatsAppBubble from "@/components/sales/WhatsAppBubble";
import MetaTemplates from "@/components/sales/MetaTemplates";
import SegmentedControl from "@/components/shared/SegmentedControl";
import { useAgentStore } from "@/stores/agentStore";
import { errorText, getSalesSettings, listMedia, saveSalesSettings, savedMessagesApi } from "@/api/sales";
import type { ButtonActionType, SalesMedia, SalesSettings, SavedButton, SavedMessage, SavedMessageInput } from "@/types/sales";
import { cn } from "@/lib/utils";

/**
 * Saved messages: answers the owner writes once and the assistant sends
 * exactly, with no AI involved.
 *
 * The problem: "Price list", "Store timings" and "Location" are asked all day.
 * Letting the AI re-word them each time is slower, costs money, and risks a
 * wrong figure. A saved message is sent word for word.
 *
 * Each message can carry a photo or PDF, a link, and up to three reply
 * buttons. A button either sends another saved message, a text, a file or a
 * link, or hands the conversation to the AI or to a person. A button keeps
 * its hidden id when it is renamed, so a customer tapping yesterday's message
 * still gets the right answer.
 */

const input =
  "w-full rounded-ctl border border-border bg-bg-card px-3 py-2 text-sm text-text outline-none focus:border-border-strong";

const ACTIONS: { value: ButtonActionType; label: string }[] = [
  { value: "send_saved_message", label: "Send a saved message" },
  { value: "send_text", label: "Send a short text" },
  { value: "send_media", label: "Send a photo or PDF" },
  { value: "send_link", label: "Send a link" },
  { value: "ask_ai", label: "Let the AI answer" },
  { value: "request_human", label: "Call me in (a person replies)" },
  { value: "opt_out", label: "Stop messages (opt out)" },
];

const BLANK: SavedMessageInput = { name: "", body: "", media_id: null, link_url: "", buttons: [] };

function fill(text: string, business: string) {
  return text
    .replaceAll("{business_name}", business || "your business")
    .replaceAll("{customer_name_comma}", ", Priya")
    .replaceAll("{customer_name}", "Priya");
}

export default function SalesMessagesPage() {
  const { slug } = useParams<{ slug: string }>();
  const agent = useAgentStore((s) => s.agents.find((a) => a.slug === slug) ?? null);
  const [items, setItems] = useState<SavedMessage[] | null>(null);
  const [media, setMedia] = useState<SalesMedia[]>([]);
  const [settings, setSettings] = useState<SalesSettings | null>(null);
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [draft, setDraft] = useState<SavedMessageInput>(BLANK);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  // Saved messages and Meta templates sit side by side, clearly apart:
  // one is the owner's own text, the other Meta-approved and needed
  // once the customer's 24-hour window has closed.
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "templates" ? "templates" : "saved";

  async function load() {
    if (!agent) return;
    try {
      const [list, files, s] = await Promise.all([
        savedMessagesApi.list(agent.id),
        listMedia(agent.id),
        getSalesSettings(agent.id),
      ]);
      setItems(list);
      setMedia(files);
      setSettings(s);
    } catch (e) {
      setMessage({ ok: false, text: errorText(e, "Could not load saved messages.") });
      setItems([]);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agent]);

  const welcomeId = (settings?.config.welcome_saved_message_id as string | undefined) || "";
  const business = settings?.config.business?.name ?? "";
  const mediaById = useMemo(() => new Map(media.map((m) => [m.id, m])), [media]);

  function open(row: SavedMessage | null) {
    setMessage(null);
    if (!row) {
      setEditing("new");
      setDraft(BLANK);
      return;
    }
    setEditing(row.id);
    setDraft({ name: row.name, body: row.body, media_id: row.media_id, link_url: row.link_url, buttons: row.buttons });
  }

  function setButton(i: number, patch: Partial<SavedButton>) {
    setDraft((d) => ({ ...d, buttons: d.buttons.map((b, j) => (j === i ? { ...b, ...patch } : b)) }));
  }

  async function save() {
    if (!agent) return;
    setBusy(true);
    setMessage(null);
    try {
      const body = { ...draft, media_id: draft.media_id || null };
      const saved =
        editing === "new"
          ? await savedMessagesApi.create(agent.id, body)
          : await savedMessagesApi.update(agent.id, editing as string, body);
      await load();
      open(saved);
      setMessage({ ok: true, text: "Saved." });
    } catch (e) {
      setMessage({ ok: false, text: errorText(e, "Could not save this message.") });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!agent || !editing || editing === "new") return;
    if (!window.confirm(`Delete “${draft.name}”? Buttons that send it will stop working.`)) return;
    try {
      await savedMessagesApi.remove(agent.id, editing);
      setEditing(null);
      await load();
    } catch (e) {
      setMessage({ ok: false, text: errorText(e, "Could not delete.") });
    }
  }

  async function makeWelcome() {
    if (!agent || !settings || !editing || editing === "new") return;
    try {
      const next = await saveSalesSettings(agent.id, { ...settings.config, welcome_saved_message_id: editing });
      setSettings(next);
      setMessage({ ok: true, text: "This is now the first message new customers get." });
    } catch (e) {
      setMessage({ ok: false, text: errorText(e, "Could not set the welcome.") });
    }
  }

  const tabs = (
    <SegmentedControl<"saved" | "templates">
      aria-label="Kind of message"
      value={tab}
      onChange={(v) => setParams(v === "templates" ? { tab: "templates" } : {})}
      options={[
        { value: "saved", label: "Saved messages" },
        { value: "templates", label: "Meta templates" },
      ]}
    />
  );

  if (agent && tab === "templates") {
    return (
      <div className="space-y-5">
        <PageHeader title="Messages"
          subtitle="Meta templates: approved by Meta, and the only way to message a customer whose 24-hour window has closed." />
        {tabs}
        <MetaTemplates agentId={agent.id} />
      </div>
    );
  }

  if (!agent || items === null) return <LoadingSpinner />;

  const others = items.filter((m) => m.id !== editing);
  const attached = draft.media_id ? mediaById.get(draft.media_id) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Messages"
        subtitle="Saved messages: answers you write once, sent exactly as written while the customer's 24-hour window is open. No AI involved."
        actions={
          <Button variant="primary" icon={<Plus size={15} />} onClick={() => open(null)}>
            New message
          </Button>
        }
      />
      {tabs}
      {message && (
        <p role="status" className={message.ok ? "flex items-center gap-2 text-sm text-success" : "text-sm text-danger"}>
          {message.ok && <CheckCircle2 size={15} />} {message.text}
        </p>
      )}

      {items.length === 0 && editing === null ? (
        <EmptyState
          icon={<MessageSquarePlus size={22} />}
          title="No saved messages yet"
          description="Start with a welcome: a greeting and three buttons such as “Price list”, “Visit us” and “Help me choose”."
          action={
            <Button variant="primary" onClick={() => open(null)}>
              Write the first one
            </Button>
          }
        />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2" role="list" aria-label="Saved messages">
            {items.map((m) => (
              <button
                key={m.id}
                type="button"
                role="listitem"
                onClick={() => open(m)}
                title={m.body}
                className={cn(
                  "flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm transition-colors",
                  editing === m.id
                    ? "border-text bg-text text-white"
                    : "border-border bg-bg-card text-text hover:border-border-light hover:bg-bg-hover",
                )}
              >
                {m.id === welcomeId && <Star size={13} className={editing === m.id ? "text-white" : "text-success"} />}
                {m.name}
                {m.buttons.length > 0 && <span className="text-xs opacity-60">· {m.buttons.length} buttons</span>}
              </button>
            ))}
          </div>

          {editing === null ? (
            <Card className="p-8 text-center text-sm text-text-dim">Choose a message to edit, or write a new one.</Card>
          ) : (
            <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,19rem)] xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
              <Card className="pb-5">
                <CardHeader title={editing === "new" ? "New message" : draft.name || "Message"} />
                <div className="space-y-4 px-5 pt-4">
                  <Field label="Name (only you see this)">
                    <input className={input} value={draft.name} maxLength={80} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
                  </Field>
                  <Field
                    label="Message"
                    hint={`{customer_name} and {business_name} are filled in. ${draft.buttons.length ? "With buttons, at most 1024 characters." : ""}`}
                  >
                    <textarea
                      className={input}
                      rows={4}
                      maxLength={draft.buttons.length ? 1024 : 4096}
                      value={draft.body}
                      onChange={(e) => setDraft({ ...draft, body: e.target.value })}
                    />
                  </Field>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Photo or PDF on top" hint="Upload files on the Catalogue page.">
                      <select
                        className={input}
                        value={draft.media_id ?? ""}
                        onChange={(e) => setDraft({ ...draft, media_id: e.target.value || null })}
                      >
                        <option value="">None</option>
                        {media.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.kind === "image" ? "Photo" : "PDF"} · {m.filename}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Link (optional)">
                      <input
                        className={input}
                        placeholder="https://"
                        value={draft.link_url}
                        onChange={(e) => setDraft({ ...draft, link_url: e.target.value })}
                      />
                    </Field>
                  </div>

                  <div>
                    <p className="mb-2 text-sm text-text-muted">Reply buttons ({draft.buttons.length} of 3)</p>
                    <div className="space-y-3">
                      {draft.buttons.map((b, i) => {
                        const type = b.action?.type ?? "send_text";
                        return (
                          <div key={b.id || i} className="space-y-2 rounded-ctl border border-border p-3">
                            <div className="flex gap-2">
                              <input
                                className={input}
                                placeholder="Button title"
                                maxLength={20}
                                value={b.title}
                                onChange={(e) => setButton(i, { title: e.target.value })}
                              />
                              <span className="self-center text-xs text-text-dim">{b.title.length}/20</span>
                              <Button
                                variant="ghost"
                                size="sm"
                                aria-label="Remove button"
                                icon={<X size={14} />}
                                onClick={() => setDraft({ ...draft, buttons: draft.buttons.filter((_, j) => j !== i) })}
                              />
                            </div>
                            <select
                              className={input}
                              value={type}
                              onChange={(e) => setButton(i, { action: { type: e.target.value as ButtonActionType } })}
                            >
                              {ACTIONS.map((a) => (
                                <option key={a.value} value={a.value}>
                                  When tapped: {a.label}
                                </option>
                              ))}
                            </select>
                            {type === "send_saved_message" && (
                              <select
                                className={input}
                                value={b.action?.saved_message_id ?? ""}
                                onChange={(e) => setButton(i, { action: { type, saved_message_id: e.target.value } })}
                              >
                                <option value="">Choose a saved message…</option>
                                {others.map((m) => (
                                  <option key={m.id} value={m.id}>{m.name}</option>
                                ))}
                              </select>
                            )}
                            {type === "send_text" && (
                              <textarea
                                className={input}
                                rows={2}
                                maxLength={1024}
                                placeholder="The text to send"
                                value={b.action?.text ?? ""}
                                onChange={(e) => setButton(i, { action: { type, text: e.target.value } })}
                              />
                            )}
                            {type === "send_media" && (
                              <select
                                className={input}
                                value={b.action?.media_id ?? ""}
                                onChange={(e) => setButton(i, { action: { type, media_id: e.target.value } })}
                              >
                                <option value="">Choose a file…</option>
                                {media.map((m) => (
                                  <option key={m.id} value={m.id}>{m.filename}</option>
                                ))}
                              </select>
                            )}
                            {type === "send_link" && (
                              <input
                                className={input}
                                placeholder="https://"
                                value={b.action?.url ?? ""}
                                onChange={(e) => setButton(i, { action: { type, url: e.target.value } })}
                              />
                            )}
                            {type === "ask_ai" && (
                              <input
                                className={input}
                                maxLength={500}
                                placeholder="Optional: what the AI should do, e.g. ask about budget first"
                                value={b.action?.instructions ?? ""}
                                onChange={(e) => setButton(i, { action: { type, instructions: e.target.value } })}
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                    {draft.buttons.length < 3 && (
                      <Button
                        className="mt-2"
                        size="sm"
                        icon={<Plus size={14} />}
                        onClick={() =>
                          setDraft({ ...draft, buttons: [...draft.buttons, { id: "", title: "", action: { type: "send_text" } }] })
                        }
                      >
                        Add a button
                      </Button>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button variant="primary" icon={<Save size={15} />} loading={busy} onClick={() => void save()}>
                      Save
                    </Button>
                    {editing !== "new" && editing !== welcomeId && (
                      <Button icon={<Star size={15} />} onClick={() => void makeWelcome()}>
                        Use as welcome
                      </Button>
                    )}
                    {editing !== "new" && editing !== welcomeId && (
                      <Button variant="danger" icon={<Trash2 size={15} />} onClick={() => void remove()}>
                        Delete
                      </Button>
                    )}
                  </div>
                </div>
              </Card>

              <div className="md:sticky md:top-4 md:h-fit">
                <p className="mb-2 text-xs font-medium uppercase tracking-wide text-text-dim">What Priya sees</p>
                <div className="rounded-card bg-[#efeae2] p-4">
                  {draft.body || attached || draft.buttons.length ? (
                    <WhatsAppBubble
                      agentId={agent.id}
                      from="business"
                      text={fill(draft.body, business)}
                      media={attached ? { id: attached.id, kind: attached.kind, filename: attached.filename } : null}
                      linkUrl={draft.link_url || null}
                      buttons={draft.buttons.map((b) => ({ id: b.id, title: b.title }))}
                    />
                  ) : (
                    <p className="py-8 text-center text-xs text-text-dim">Start typing to see the message.</p>
                  )}
                </div>
                <p className="mt-2 text-xs text-text-dim">
                  {editing === welcomeId
                    ? "This is the welcome: new customers get it when they say hi."
                    : "Buttons can be tapped in Test chat once saved."}
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
