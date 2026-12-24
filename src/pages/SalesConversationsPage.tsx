import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  Bot,
  Clock,
  FlaskConical,
  Hand,
  MessageCircle,
  Paperclip,
  Play,
  Search,
  Send,
  StickyNote,
} from "lucide-react";
import PageHeader from "@/components/shared/PageHeader";
import Badge from "@/components/shared/Badge";
import Button from "@/components/shared/Button";
import { Card } from "@/components/shared/Card";
import EmptyState from "@/components/shared/EmptyState";
import LoadingSpinner from "@/components/shared/LoadingSpinner";
import { useAgentStore } from "@/stores/agentStore";
import {
  errorText,
  getSalesSettings,
  inboxApi,
  leadsApi,
  listSalesMessages,
  newClientId,
  offeringsApi,
  savedMessagesApi,
  uploadMedia,
  type InboxFilter,
} from "@/api/sales";
import type {
  ConversationDetail,
  NamedRef,
  SalesConfig,
  SalesConversation,
  SalesMessage,
  SavedMessage,
  TeamMember,
} from "@/types/sales";
import { cn } from "@/lib/utils";
import WhatsAppBubble from "@/components/sales/WhatsAppBubble";
import LeadPanel, { NewLeadButton, when } from "@/components/sales/LeadPanel";
import ChatAutomationPanel, { TemplateSender } from "@/components/sales/ChatAutomation";

/**
 * The inbox: every customer chat, and the owner's place to step in.
 *
 * The problem it solves: Kavya asks "do you deliver to Madurai by Friday?"
 * and the assistant does not know. Until now the owner could only read the
 * chat here and reply from their phone. Now they can see the question
 * waiting, take the chat over (the assistant stops for this one customer
 * only), answer from the business's own WhatsApp number, and hand it back.
 *
 * Replies typed here go through the same send queue as the assistant's, so a
 * double click is still one message, and WhatsApp's 24-hour rule is checked
 * before anything is queued. Test chats are recorded, never sent.
 */

const STATUS: Record<string, { text: string; ticks?: string; tone?: string }> = {
  queued: { text: "Waiting to send", ticks: "🕓" },
  sending: { text: "Sending", ticks: "🕓" },
  sent: { text: "Sent", ticks: "✓" },
  delivered: { text: "Delivered", ticks: "✓✓" },
  read: { text: "Read", ticks: "✓✓", tone: "text-info" },
  failed: { text: "Not sent", tone: "text-danger" },
  uncertain: { text: "Unconfirmed", tone: "text-warning" },
  cancelled: { text: "Withdrawn", tone: "text-text-dim" },
};

const SHOW: { value: NonNullable<InboxFilter["show"]>; label: string }[] = [
  { value: "all", label: "All" },
  { value: "unread", label: "Unread" },
  { value: "attention", label: "Waiting for you" },
  { value: "taken_over", label: "Taken over" },
  { value: "opted_out", label: "Opted out" },
  { value: "test", label: "Test" },
];

const input =
  "w-full rounded-ctl border border-border bg-bg-card px-3 py-2 text-sm text-text outline-none focus:border-border-strong";

function senderLabel(m: SalesMessage): string {
  if (m.direction === "in") return "";
  if (m.sender === "human") return m.sent_by ? `You · ${m.sent_by}` : "You";
  if (m.sender === "ai") return "AI";
  if (m.saved_message_name) return `Saved: ${m.saved_message_name}`;
  return "Automatic";
}

function withdrawnWhy(m: SalesMessage) {
  if (m.status !== "cancelled") return null;
  return m.error_code === "taken_over" ? "Not sent: you took over this chat." : "Not sent.";
}

export default function SalesConversationsPage() {
  const { slug } = useParams<{ slug: string }>();
  const [params, setParams] = useSearchParams();
  const agent = useAgentStore((s) => s.agents.find((a) => a.slug === slug) ?? null);
  const agentId = agent?.id ?? "";

  const [filter, setFilter] = useState<InboxFilter>({ show: "all" });
  const [q, setQ] = useState("");
  const [chats, setChats] = useState<SalesConversation[] | null>(null);
  const [detail, setDetail] = useState<ConversationDetail | null>(null);
  const [messages, setMessages] = useState<SalesMessage[]>([]);
  const [config, setConfig] = useState<SalesConfig | null>(null);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [offerings, setOfferings] = useState<NamedRef[]>([]);
  const [saved, setSaved] = useState<SavedMessage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const openId = params.get("c");

  // Reference data, once per business.
  useEffect(() => {
    if (!agentId) return;
    getSalesSettings(agentId).then((s) => setConfig(s.config)).catch(() => setConfig(null));
    leadsApi.team(agentId).then(setTeam).catch(() => setTeam([]));
    offeringsApi.list(agentId).then((o) => setOfferings(o.map((x) => ({ id: x.id, name: x.name })))).catch(() => setOfferings([]));
    savedMessagesApi.list(agentId).then(setSaved).catch(() => setSaved([]));
  }, [agentId]);

  // Search waits for a pause in typing.
  useEffect(() => {
    const t = setTimeout(() => setFilter((f) => ({ ...f, q: q.trim() || undefined })), 300);
    return () => clearTimeout(t);
  }, [q]);

  const loadList = useCallback(() => {
    if (!agentId) return;
    inboxApi
      .list(agentId, filter)
      .then((rows) => {
        setChats(rows);
        setError(null);
      })
      .catch((e) => setError(errorText(e, "Could not load conversations.")));
  }, [agentId, filter]);

  const loadChat = useCallback(
    async (markRead: boolean) => {
      if (!agentId || !openId) return;
      try {
        const [d, msgs] = await Promise.all([
          markRead ? inboxApi.read(agentId, openId) : inboxApi.detail(agentId, openId),
          listSalesMessages(agentId, openId),
        ]);
        setDetail(d);
        setMessages(msgs);
      } catch (e) {
        setError(errorText(e, "Could not load that chat."));
      }
    },
    [agentId, openId],
  );

  useEffect(loadList, [loadList]);
  useEffect(() => {
    setDetail(null);
    setMessages([]);
    void loadChat(true).then(loadList);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openId, agentId]);

  // New customer messages appear without a reload.
  useEffect(() => {
    const t = setInterval(() => {
      if (document.hidden) return;
      loadList();
      void loadChat(false);
    }, 8000);
    return () => clearInterval(t);
  }, [loadList, loadChat]);

  const refresh = useCallback(() => {
    void loadChat(false);
    loadList();
  }, [loadChat, loadList]);

  const open = (id: string) => setParams({ c: id });

  if (!chats && !error) return <LoadingSpinner />;

  return (
    <div className="space-y-5">
      <PageHeader title="Conversations" subtitle="Every customer chat. Step in when a customer needs a person." />
      {error && <p role="alert" className="rounded-ctl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] xl:grid-cols-[minmax(0,19rem)_minmax(0,1fr)_minmax(0,21rem)]">
        <ChatList
          chats={chats ?? []}
          config={config}
          filter={filter}
          q={q}
          openId={openId}
          onQ={setQ}
          onFilter={setFilter}
          onOpen={open}
          slug={slug ?? ""}
        />

        <Card className="flex min-h-[34rem] flex-col overflow-hidden">
          {!openId ? (
            <p className="m-auto p-8 text-center text-sm text-text-dim">Choose a conversation to read it.</p>
          ) : !detail ? (
            <div className="m-auto"><LoadingSpinner /></div>
          ) : (
            <ChatPane agentId={agentId} detail={detail} messages={messages} saved={saved} onChanged={refresh} onDetail={setDetail} />
          )}
        </Card>

        {detail && config && (
          <Card className="space-y-5 p-4 lg:col-span-2 xl:col-span-1">
            {detail.lead ? (
              <LeadPanel
                agentId={agentId}
                lead={detail.lead}
                config={config}
                team={team}
                offerings={offerings}
                escalations={detail.escalations}
                onChanged={refresh}
              />
            ) : (
              <p className="text-sm text-text-dim">No lead for this chat yet. One opens when the customer sends a message.</p>
            )}
            <NewLeadButton agentId={agentId} conversationId={detail.conversation.id} onDone={refresh} />
            <ChatAutomationPanel agentId={agentId} conversationId={detail.conversation.id} version={detail} />
            {detail.other_leads.length > 0 && (
              <div className="space-y-1 text-xs">
                <p className="font-medium uppercase tracking-wide text-text-dim">Earlier and other leads</p>
                {detail.other_leads.map((l) => (
                  <p key={l.id} className="text-text-muted">
                    {l.title || "Lead"} · {l.stage_label} · opened {when(l.created_at)}
                  </p>
                ))}
              </div>
            )}
            <Notes agentId={agentId} detail={detail} onChanged={refresh} />
            {detail.escalations.some((e) => e.status === "resolved") && (
              <details className="text-xs">
                <summary className="cursor-pointer text-text-muted">Resolved questions</summary>
                <ul className="mt-2 space-y-1.5">
                  {detail.escalations.filter((e) => e.status === "resolved").map((e) => (
                    <li key={e.id} className="text-text-muted">
                      {e.question}
                      <span className="block text-text-dim">
                        Resolved by {e.resolved_by_name} · {when(e.resolved_at)}{e.resolution_note ? ` · ${e.resolution_note}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the list

function ChatList({
  chats, config, filter, q, openId, onQ, onFilter, onOpen, slug,
}: {
  chats: SalesConversation[];
  config: SalesConfig | null;
  filter: InboxFilter;
  q: string;
  openId: string | null;
  onQ: (v: string) => void;
  onFilter: (f: InboxFilter) => void;
  onOpen: (id: string) => void;
  slug: string;
}) {
  const nothingAtAll = chats.length === 0 && !filter.q && (filter.show ?? "all") === "all" && !filter.stage;
  return (
    <Card className="flex max-h-[46rem] flex-col overflow-hidden">
      <div className="space-y-2 border-b border-border p-3">
        <label className="relative block">
          <Search size={14} className="absolute left-2.5 top-2.5 text-text-dim" />
          <input className={cn(input, "pl-8")} placeholder="Search name, number or message" aria-label="Search conversations"
            value={q} onChange={(e) => onQ(e.target.value)} />
        </label>
        <div className="flex flex-wrap gap-1">
          {SHOW.map((s) => (
            <button key={s.value} type="button" onClick={() => onFilter({ ...filter, show: s.value })}
              className={cn(
                "rounded-full border px-2.5 py-0.5 text-xs",
                (filter.show ?? "all") === s.value ? "border-accent bg-accent/10 text-text" : "border-border text-text-muted hover:bg-bg-hover",
              )}>
              {s.label}
            </button>
          ))}
        </div>
        {config && (
          <select className={cn(input, "py-1.5 text-xs")} aria-label="Lead stage" value={filter.stage ?? ""}
            onChange={(e) => onFilter({ ...filter, stage: e.target.value || undefined })}>
            <option value="">Every stage</option>
            {config.pipeline_stages.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
        )}
      </div>
      <div className="flex-1 divide-y divide-border overflow-y-auto">
        {nothingAtAll ? (
          <EmptyState
            icon={<MessageCircle size={22} />}
            title="No conversations yet"
            description="When a customer messages your WhatsApp number, the chat appears here. Try it first in Test chat."
            action={<Link to={`/a/${slug}/sales-test`}><Button variant="primary">Open Test chat</Button></Link>}
          />
        ) : chats.length === 0 ? (
          <p className="p-6 text-center text-sm text-text-dim">No chats match.</p>
        ) : (
          chats.map((c) => (
            <button key={c.id} type="button" onClick={() => onOpen(c.id)}
              className={cn("block w-full px-3.5 py-3 text-left transition-colors hover:bg-bg-hover", openId === c.id && "bg-bg-hover")}>
              <div className="flex items-center justify-between gap-2">
                <span className={cn("truncate text-sm text-text", c.unread_count > 0 ? "font-semibold" : "font-medium")}>
                  {c.customer_name || c.customer_number}
                </span>
                <span className="flex shrink-0 items-center gap-1.5 text-xs text-text-dim">
                  {when(c.last_message_at ?? c.updated_at)}
                  {c.unread_count > 0 && (
                    <span className="rounded-full bg-success px-1.5 text-[11px] font-semibold text-white" aria-label={`${c.unread_count} unread`}>
                      {c.unread_count}
                    </span>
                  )}
                </span>
              </div>
              {c.last_message && <p className="mt-0.5 truncate text-xs text-text-muted">{c.last_message}</p>}
              <div className="mt-1.5 flex flex-wrap gap-1">
                {c.needs_attention && (
                  <Badge tone="warning" icon={<AlertCircle size={11} />}>
                    Waiting for you{c.open_questions ? ` (${c.open_questions})` : ""}
                  </Badge>
                )}
                {c.mode === "human" && <Badge tone="accent" icon={<Hand size={11} />}>Taken over</Badge>}
                {c.lead_stage_label && (
                  <Badge tone={c.lead_stage_kind === "won" ? "success" : c.lead_stage_kind === "lost" ? "danger" : "neutral"}>
                    {c.lead_stage_label}
                  </Badge>
                )}
                {c.campaign_name && <Badge tone="info">{c.campaign_name}</Badge>}
                {c.is_simulated && <Badge tone="info" icon={<FlaskConical size={11} />}>Test</Badge>}
                {c.opted_out && <Badge tone="danger">Opted out</Badge>}
                {!c.window_open && <Badge icon={<Clock size={11} />}>24h closed</Badge>}
              </div>
            </button>
          ))
        )}
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------- the chat

function ChatPane({
  agentId, detail, messages, saved, onChanged, onDetail,
}: {
  agentId: string;
  detail: ConversationDetail;
  messages: SalesMessage[];
  saved: SavedMessage[];
  onChanged: () => void;
  onDetail: (d: ConversationDetail) => void;
}) {
  const c = detail.conversation;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [messages.length, c.id]);
  useEffect(() => {
    setError(null);
    setNotice(null);
  }, [c.id]);

  async function toggle() {
    setBusy(true);
    setError(null);
    try {
      onDetail(c.mode === "human" ? await inboxApi.resume(agentId, c.id) : await inboxApi.takeOver(agentId, c.id));
      setNotice(
        c.mode === "human"
          ? "The assistant answers this chat again from the next customer message. It can see what you wrote."
          : "You have this chat. The assistant will not reply to this customer until you resume it.",
      );
      onChanged();
    } catch (e) {
      setError(errorText(e, "That did not work."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-4 py-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-text">{c.customer_name || c.customer_number}</p>
          <p className="text-xs text-text-dim">
            {c.customer_number}
            {c.is_simulated && " · Test chat: nothing here reaches WhatsApp"}
          </p>
        </div>
        <Button size="sm" variant={c.mode === "human" ? "primary" : "secondary"} loading={busy}
          icon={c.mode === "human" ? <Play size={13} /> : <Hand size={13} />} onClick={() => void toggle()}>
          {c.mode === "human" ? "Resume assistant" : "Take over"}
        </Button>
      </div>

      {c.mode === "human" && (
        <p className="flex items-center gap-2 border-b border-accent/20 bg-accent/5 px-4 py-2 text-xs text-text">
          <Hand size={13} className="shrink-0 text-accent" />
          {detail.taken_over_by_name === "Paused automatically (Settings)"
            ? "The assistant paused itself for a question, as set in Settings. Reply, then resume it."
            : `${detail.taken_over_by_name ?? "A person"} has this chat. The assistant is paused for this customer only.`}
        </p>
      )}
      {c.needs_attention && c.attention_reason && (
        <p className="flex items-center gap-2 border-b border-warning/20 bg-warning/10 px-4 py-2 text-xs text-warning">
          <AlertCircle size={13} className="shrink-0" /> {c.attention_reason}
        </p>
      )}
      {notice && <p role="status" className="border-b border-border bg-bg-subtle px-4 py-2 text-xs text-text-muted">{notice}</p>}
      {error && <p role="alert" className="border-b border-danger/20 bg-danger/10 px-4 py-2 text-xs text-danger">{error}</p>}

      <div className="flex-1 space-y-2 overflow-y-auto bg-[#efeae2] p-3" style={{ maxHeight: "32rem" }}>
        {messages.map((m) => {
          const st = STATUS[m.status];
          const who = senderLabel(m);
          return (
            <div key={m.id} className={cn(m.status === "cancelled" && "opacity-60")}>
              <WhatsAppBubble
                agentId={agentId}
                from={m.direction === "in" ? "customer" : "business"}
                text={m.body ?? (m.media ? null : `[${m.kind}]`)}
                media={m.media}
                buttons={m.buttons}
                footer={
                  <>
                    {m.direction === "out" && who && (
                      <span className={cn("mr-1 inline-flex items-center gap-0.5 font-medium", m.sender === "human" ? "text-accent" : "text-text-muted")}>
                        {m.sender === "ai" && <Bot size={11} />}
                        {who} ·
                      </span>
                    )}
                    {when(m.created_at)}
                    {m.direction === "out" && st && (
                      <span className={cn("ml-1", st.tone)} title={st.text}>
                        {st.ticks ?? ""} {st.ticks ? "" : st.text}
                      </span>
                    )}
                    {withdrawnWhy(m) && <span className="block text-text-dim">{withdrawnWhy(m)}</span>}
                    {m.error && m.direction === "out" && m.status !== "cancelled" && <span className="block text-danger">{m.error}</span>}
                  </>
                }
              />
            </div>
          );
        })}
        <div ref={bottom} />
      </div>

      <Composer agentId={agentId} detail={detail} saved={saved} onSent={(note) => { setNotice(note); onChanged(); }} />
    </>
  );
}

// ---------------------------------------------------------------- replying

function Composer({
  agentId, detail, saved, onSent,
}: {
  agentId: string;
  detail: ConversationDetail;
  saved: SavedMessage[];
  onSent: (note: string) => void;
}) {
  const c = detail.conversation;
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [savedId, setSavedId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // One id per message being sent: a retry after a dropped connection, or a
  // double click, reuses it, so the customer gets the message once.
  const pending = useRef<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setText("");
    setFile(null);
    setSavedId("");
    setError(null);
    pending.current = null;
  }, [c.id]);

  const closesIn = useMemo(() => {
    if (!detail.reply.window_closes_at) return null;
    const ms = new Date(detail.reply.window_closes_at).getTime() - Date.now();
    if (ms <= 0) return null;
    const h = Math.floor(ms / 3600000);
    return h >= 1 ? `${h}h` : `${Math.max(1, Math.round(ms / 60000))} min`;
  }, [detail.reply.window_closes_at]);

  if (!detail.reply.allowed) {
    return (
      <div className="border-t border-border bg-bg-subtle">
        <p className="flex items-start gap-2 px-4 py-3 text-sm text-text-muted">
          <Clock size={15} className="mt-0.5 shrink-0" />
          <span>{detail.reply.reason}</span>
        </p>
        {!detail.reply.opted_out && !c.window_open && (
          <TemplateSender agentId={agentId} conversationId={c.id} onSent={onSent} />
        )}
      </div>
    );
  }

  async function send() {
    if (busy) return;
    const chosen = saved.find((s) => s.id === savedId);
    if (!text.trim() && !file && !chosen) return;
    setBusy(true);
    setError(null);
    pending.current ??= newClientId();
    try {
      let result;
      if (chosen) {
        result = await inboxApi.reply(agentId, c.id, { kind: "saved", saved_message_id: chosen.id, client_id: pending.current });
      } else if (file) {
        const media = await uploadMedia(agentId, file);
        result = await inboxApi.reply(agentId, c.id, { kind: "media", media_id: media.id, text: text.trim() || undefined, client_id: pending.current });
      } else {
        result = await inboxApi.reply(agentId, c.id, { kind: "text", text: text.trim(), client_id: pending.current });
      }
      pending.current = null;
      setText("");
      setFile(null);
      setSavedId("");
      onSent(result.note);
    } catch (e) {
      setError(errorText(e, "Not sent. Try again."));
    } finally {
      setBusy(false);
    }
  }

  const savedChoices = detail.reply.opted_out ? [] : saved;
  return (
    <div className="space-y-2 border-t border-border p-3">
      {error && <p role="alert" className="text-xs text-danger">{error}</p>}
      {c.mode === "ai" && (
        <p className="text-xs text-text-dim">Sending a reply takes this chat over: the assistant pauses for this customer until you resume it.</p>
      )}
      {detail.reply.opted_out && (
        <p className="text-xs text-warning">This customer opted out of marketing. Reply to their question only; saved (promotional) messages are off.</p>
      )}
      {closesIn && <p className="text-xs text-text-dim">You can reply for {closesIn} more (WhatsApp's 24-hour window).</p>}
      <div className="flex flex-wrap items-center gap-2">
        {savedChoices.length > 0 && (
          <select className={cn(input, "w-auto py-1.5 text-xs")} aria-label="Send a saved message" value={savedId}
            onChange={(e) => { setSavedId(e.target.value); setFile(null); }}>
            <option value="">Saved message…</option>
            {savedChoices.map((s) => <option key={s.id} value={s.id}>{s.name}{s.buttons.length ? " (buttons)" : ""}</option>)}
          </select>
        )}
        <input ref={fileInput} type="file" className="hidden" accept="image/jpeg,image/png,image/webp,application/pdf"
          onChange={(e) => { setFile(e.target.files?.[0] ?? null); setSavedId(""); e.target.value = ""; }} />
        <Button size="sm" variant="ghost" icon={<Paperclip size={13} />} onClick={() => fileInput.current?.click()}>
          Photo or PDF
        </Button>
        {file && (
          <span className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-xs text-text">
            {file.name}
            <button type="button" aria-label="Remove file" className="text-text-dim" onClick={() => setFile(null)}>×</button>
          </span>
        )}
        {savedId && <span className="text-xs text-text-muted">Sends “{saved.find((s) => s.id === savedId)?.name}” as saved.</span>}
      </div>
      <div className="flex items-end gap-2">
        <textarea
          className={cn(input, "min-h-[2.75rem] resize-y")}
          rows={2}
          maxLength={4096}
          disabled={!!savedId}
          placeholder={file ? "Caption (optional)" : savedId ? "" : "Type a reply…"}
          aria-label="Reply"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send();
            }
          }}
        />
        <Button variant="primary" loading={busy} icon={<Send size={15} />} onClick={() => void send()}
          disabled={!text.trim() && !file && !savedId}>
          Send
        </Button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- notes

function Notes({ agentId, detail, onChanged }: { agentId: string; detail: ConversationDetail; onChanged: () => void }) {
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <section className="space-y-2">
      <p className="flex items-center gap-1 text-xs font-medium uppercase tracking-wide text-text-dim">
        <StickyNote size={12} /> Notes for your team
      </p>
      <p className="text-xs text-text-dim">Never sent to the customer, and never shown to the assistant.</p>
      <div className="flex gap-1.5">
        <input className={cn(input, "py-1.5")} maxLength={4000} placeholder="e.g. Prefers evening calls" aria-label="New note"
          value={body} onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && body.trim() && document.getElementById(`add-note-${detail.conversation.id}`)?.click()} />
        <Button id={`add-note-${detail.conversation.id}`} size="sm" loading={busy} disabled={!body.trim()}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await inboxApi.note(agentId, detail.conversation.id, body.trim());
              setBody("");
              onChanged();
            } catch (e) {
              setError(errorText(e, "Could not save the note."));
            } finally {
              setBusy(false);
            }
          }}>
          Add
        </Button>
      </div>
      {error && <p className="text-xs text-danger">{error}</p>}
      <ul className="space-y-1.5">
        {detail.notes.map((n) => (
          <li key={n.id} className="rounded-ctl bg-bg-subtle px-2.5 py-1.5 text-xs">
            <p className="whitespace-pre-wrap text-text">{n.body}</p>
            <p className="text-text-dim">{n.author_name} · {when(n.created_at)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
