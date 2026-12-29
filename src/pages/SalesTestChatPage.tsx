import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { Bot, ClipboardList, FlaskConical, MessageSquareText, RotateCcw, Send, ShieldCheck, UserRound } from "lucide-react";
import PageHeader from "@/components/shared/PageHeader";
import Button from "@/components/shared/Button";
import Badge from "@/components/shared/Badge";
import { Card, CardHeader } from "@/components/shared/Card";
import WhatsAppBubble from "@/components/sales/WhatsAppBubble";
import { useAgentStore } from "@/stores/agentStore";
import { errorText, listSalesConversations, listSalesMessages, simulateSales } from "@/api/sales";
import type { SalesMessage, SimulateResult } from "@/types/sales";

/**
 * Test chat: be the customer, see exactly what they would get, and why.
 *
 * The problem: an owner who sets up a welcome with buttons, a catalogue and
 * offers wants to see it the way Priya would before any real customer does,
 * and wants to know which replies were fixed and which came from the AI.
 * Real WhatsApp delivery is not live yet either.
 *
 * Each message goes through the same pipeline as a real WhatsApp message;
 * only the final hand-off to WhatsApp is replaced by a recorder. Buttons can
 * be tapped. Every reply is labelled: a saved message, a rule, or the AI
 * (with the catalogue facts it was built from). Nothing reaches a phone.
 */

type Line =
  | { id: string; from: "customer"; text: string }
  | { id: string; from: "business"; message: SalesMessage }
  | { id: string; from: "note"; text: string; tone: "warning" | "info" };

function inr(v: string | number | null | undefined) {
  if (v === null || v === undefined || v === "") return "on request";
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(v));
}

function SourceLabel({ m }: { m: SalesMessage }) {
  if (m.sender === "human") return <Badge icon={<UserRound size={11} />}>{m.sent_by ? `Sent by ${m.sent_by}` : "You"}</Badge>;
  if (m.sender === "ai") return <Badge tone="accent" icon={<Bot size={11} />}>AI</Badge>;
  if (m.saved_message_name) return <Badge tone="success" icon={<MessageSquareText size={11} />}>Saved: {m.saved_message_name}</Badge>;
  return <Badge icon={<ClipboardList size={11} />}>Fixed reply</Badge>;
}

// The problem: leaving this page (to take the chat over in Conversations, say)
// and coming back made up a new pretend customer, so the chat was gone and the
// owner's handover could not be tried. The customer is now remembered for each
// agent in this browser, until "New customer".
const customerKey = (agentId: string) => `sales-test-customer:${agentId}`;
const newCustomer = () => String(Math.floor(Math.random() * 9000) + 1000);

function rememberedCustomer(agentId: string | undefined): string {
  if (!agentId) return newCustomer();
  const saved = localStorage.getItem(customerKey(agentId));
  if (saved && /^\d{4}$/.test(saved)) return saved;
  const made = newCustomer();
  localStorage.setItem(customerKey(agentId), made);
  return made;
}

/** The chat so far, as the server recorded it. Internal notes are left out. */
function linesFrom(messages: SalesMessage[]): Line[] {
  const out: Line[] = [];
  for (const m of messages) {
    if (m.direction === "in") {
      out.push({ id: m.id, from: "customer", text: m.body ?? "" });
    } else if (m.sender !== "system") {
      out.push({ id: m.id, from: "business", message: m });
    }
  }
  return out;
}

export default function SalesTestChatPage() {
  const { slug } = useParams<{ slug: string }>();
  const agent = useAgentStore((s) => s.agents.find((a) => a.slug === slug) ?? null);
  const [customer, setCustomer] = useState(() => rememberedCustomer(agent?.id));
  const [lines, setLines] = useState<Line[]>([]);
  const [draft, setDraft] = useState("Hi");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [last, setLast] = useState<SimulateResult | null>(null);
  const end = useRef<HTMLDivElement>(null);

  // Braces matter: newer browsers return a promise from scrollIntoView, and
  // React would treat a returned value as a clean-up function and crash.
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth" });
  }, [lines]);

  // The agent list may arrive after the first render: pick up its customer then.
  const agentId = agent?.id;
  useEffect(() => {
    if (agentId) setCustomer(rememberedCustomer(agentId));
  }, [agentId]);

  // Coming back to the page: show this customer's chat so far.
  useEffect(() => {
    if (!agentId) return;
    let cancelled = false;
    void (async () => {
      try {
        const chats = await listSalesConversations(agentId);
        const chat = chats.find((c) => c.is_simulated && c.customer_number === `sim-${customer}`);
        const messages = chat ? await listSalesMessages(agentId, chat.id) : [];
        if (!cancelled) setLines(linesFrom(messages));
      } catch {
        /* The chat can still go on; only the earlier lines are missing. */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [agentId, customer]);

  async function run(body: { text?: string; button_id?: string; button_title?: string }, shown: string) {
    if (!agent) return;
    setBusy(true);
    setError(null);
    setLines((l) => [...l, { id: crypto.randomUUID(), from: "customer", text: shown }]);
    try {
      const result = await simulateSales(agent.id, { ...body, customer, customer_name: "Priya" });
      setLast(result);
      const next: Line[] = result.replies.map((m) => ({ id: m.id, from: "business", message: m }));
      if (result.opted_out) {
        next.push({ id: crypto.randomUUID(), from: "note", tone: "info", text: "This customer has opted out of marketing from this business." });
      } else if (result.escalated || (result.needs_attention && result.attention_reason)) {
        next.push({
          id: crypto.randomUUID(),
          from: "note",
          tone: "warning",
          text: `Passed to you: ${result.attention_reason ?? "the assistant asked for help."}`,
        });
      }
      if (result.replies.length === 0 && !result.opted_out) {
        next.push({ id: crypto.randomUUID(), from: "note", tone: "info", text: "No reply was sent for this message." });
      }
      setLines((l) => [...l, ...next]);
    } catch (e) {
      setError(errorText(e, "That message could not be tried."));
    } finally {
      setBusy(false);
    }
  }

  function send() {
    const text = draft.trim();
    if (!text) return;
    setDraft("");
    void run({ text }, text);
  }

  function restart() {
    const made = newCustomer();
    if (agent) localStorage.setItem(customerKey(agent.id), made);
    setCustomer(made);
    setLines([]);
    setDraft("Hi");
    setError(null);
    setLast(null);
  }

  if (!agent) return null;
  const captured = Object.entries(last?.captured_details ?? {});

  return (
    <div className="space-y-6">
      <PageHeader
        title="Test chat"
        subtitle="Write as a customer would, and tap the buttons. Replies go through the real assistant, but nothing is sent to WhatsApp."
        actions={
          <Button variant="secondary" icon={<RotateCcw size={15} />} onClick={restart}>
            New customer
          </Button>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,18rem)]">
        <Card className="flex h-[68vh] flex-col overflow-hidden">
          <div className="flex items-center gap-2 border-b border-border px-4 py-3 text-xs text-text-dim">
            <FlaskConical size={14} />
            Pretend customer Priya (sim-{customer})
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto bg-[#efeae2] px-4 py-4">
            {lines.length === 0 && (
              <p className="pt-10 text-center text-sm text-text-dim">
                Send “Hi” to see the welcome, or ask a real question like “silk saree under 5000?”.
              </p>
            )}
            {lines.map((line) => {
              if (line.from === "note") {
                return (
                  <p
                    key={line.id}
                    className={`mx-auto max-w-md rounded-ctl px-3 py-2 text-center text-xs ${line.tone === "warning" ? "bg-warning/15 text-warning" : "bg-bg-card text-text-dim"}`}
                  >
                    {line.text}
                  </p>
                );
              }
              if (line.from === "customer") {
                return <WhatsAppBubble key={line.id} agentId={agent.id} from="customer" text={line.text} />;
              }
              const m = line.message;
              return (
                <div key={line.id} className="space-y-1">
                  <SourceLabel m={m} />
                  <WhatsAppBubble
                    agentId={agent.id}
                    from="business"
                    text={m.body}
                    media={m.media}
                    buttons={m.buttons}
                    onTap={busy ? undefined : (b) => void run({ button_id: b.id, button_title: b.title }, b.title)}
                    footer={m.status === "failed" ? `Not sent: ${m.error ?? m.status}` : undefined}
                  />
                  {m.facts.length > 0 && (
                    <details className="ml-1 max-w-[75%] text-xs text-text-dim">
                      <summary className="cursor-pointer">Built from {m.facts.length} catalogue item{m.facts.length > 1 ? "s" : ""}</summary>
                      <ul className="mt-1 space-y-0.5">
                        {m.facts.map((f, i) => (
                          <li key={i}>
                            {String(f.name)}: {inr(f.final_price as string)}
                            {f.offer ? ` (${String(f.offer)})` : ""}
                            {f.availability ? ` · ${String(f.availability)}` : ""}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>
              );
            })}
            {busy && <p className="text-xs text-text-dim">typing…</p>}
            <div ref={end} />
          </div>
          {error && <p role="alert" className="border-t border-danger/30 bg-danger/10 px-4 py-2 text-xs text-danger">{error}</p>}
          <form
            className="flex gap-2 border-t border-border p-3"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={4096}
              placeholder="Type a message"
              className="min-w-0 flex-1 rounded-ctl border border-border bg-bg-card px-3 py-2 text-sm outline-none focus:border-border-strong"
            />
            <Button type="submit" variant="primary" loading={busy} icon={<Send size={15} />} disabled={!draft.trim()}>
              Send
            </Button>
          </form>
        </Card>

        <div className="space-y-4">
          <Card className="pb-4">
            <CardHeader title="Last message" subtitle="What happened inside." />
            <dl className="space-y-1.5 px-5 pt-3 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-text-dim">Answered by</dt>
                <dd>{!last ? "—" : last.ai_used ? "AI" : last.replies.length ? "Saved message / rule" : "Nobody"}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-text-dim">Passed to you</dt>
                <dd>{!last ? "—" : last.escalated || last.needs_attention ? "Yes" : "No"}</dd>
              </div>
              {last?.context_source && (
                <div className="flex justify-between gap-2">
                  <dt className="text-text-dim">Memory read from</dt>
                  <dd>{last.context_source === "cache" ? "Redis (fast)" : "Database"}</dd>
                </div>
              )}
            </dl>
          </Card>
          <Card className="pb-4">
            <CardHeader title="Details noted" subtitle="Saved on this customer's lead. See and change them in Leads or Conversations." />
            <div className="px-5 pt-3 text-sm">
              {captured.length === 0 ? (
                <p className="text-text-dim">Nothing yet.</p>
              ) : (
                <dl className="space-y-1">
                  {captured.map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-2">
                      <dt className="text-text-dim">{k.replace(/_/g, " ")}</dt>
                      <dd className="text-right">{String(v)}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          </Card>
          {last && last.open_questions.length > 0 && (
            <Card className="pb-4">
              <CardHeader title="Questions for you" />
              <ul className="space-y-2 px-5 pt-3 text-sm">
                {last.open_questions.slice(-5).map((q, i) => (
                  <li key={i} className="flex gap-2">
                    <UserRound size={14} className="mt-0.5 shrink-0 text-warning" />
                    {q.question}
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>

      <p className="flex max-w-xl items-start gap-2 text-xs text-text-dim">
        <ShieldCheck size={14} className="mt-0.5 shrink-0" />
        Test chats are marked as tests in Conversations and can never be sent to a real number. The AI here is the real one, so it uses your AI allowance.
      </p>
    </div>
  );
}
