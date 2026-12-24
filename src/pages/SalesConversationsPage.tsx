import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AlertCircle, Clock, FlaskConical, MessageCircle } from "lucide-react";
import PageHeader from "@/components/shared/PageHeader";
import Badge from "@/components/shared/Badge";
import Button from "@/components/shared/Button";
import { Card } from "@/components/shared/Card";
import EmptyState from "@/components/shared/EmptyState";
import LoadingSpinner from "@/components/shared/LoadingSpinner";
import { useAgentStore } from "@/stores/agentStore";
import { errorText, listSalesConversations, listSalesMessages } from "@/api/sales";
import type { SalesConversation, SalesMessage } from "@/types/sales";
import { cn } from "@/lib/utils";
import WhatsAppBubble from "@/components/sales/WhatsAppBubble";

/**
 * Conversations: every customer chat, newest first. Read-only in phase 1.
 *
 * The problem it answers: "did anyone message us, and is anyone waiting?"
 * A chat the assistant could not answer is marked "Waiting for you" with the
 * reason. Replying from here arrives with phase 4 (human takeover).
 */

const STATUS_WORDS: Record<string, string> = {
  queued: "Waiting to send",
  sending: "Sending",
  sent: "Sent",
  delivered: "Delivered",
  read: "Read",
  failed: "Not sent",
  uncertain: "Unconfirmed",
};

function when(iso: string | null) {
  if (!iso) return "";
  return new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

export default function SalesConversationsPage() {
  const { slug } = useParams<{ slug: string }>();
  const agent = useAgentStore((s) => s.agents.find((a) => a.slug === slug) ?? null);
  const [chats, setChats] = useState<SalesConversation[] | null>(null);
  const [open, setOpen] = useState<SalesConversation | null>(null);
  const [messages, setMessages] = useState<SalesMessage[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!agent) return;
    listSalesConversations(agent.id)
      .then(setChats)
      .catch((e) => setError(errorText(e, "Could not load conversations.")));
  }, [agent]);

  useEffect(() => {
    if (!agent || !open) return;
    listSalesMessages(agent.id, open.id)
      .then(setMessages)
      .catch((e) => setError(errorText(e, "Could not load that chat.")));
  }, [agent, open]);

  if (!chats && !error) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <PageHeader title="Conversations" subtitle="Customers who messaged this business on WhatsApp." />
      {error && <p role="alert" className="rounded-ctl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>}

      {chats && chats.length === 0 ? (
        <EmptyState
          icon={<MessageCircle size={22} />}
          title="No conversations yet"
          description="When a customer messages your WhatsApp number, the chat appears here. Try it first in Test chat."
          action={
            <Link to={`/a/${slug}/sales-test`}>
              <Button variant="primary">Open Test chat</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
          <Card className="divide-y divide-border overflow-hidden">
            {(chats ?? []).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setOpen(c)}
                className={cn(
                  "block w-full px-4 py-3 text-left transition-colors hover:bg-bg-hover",
                  open?.id === c.id && "bg-bg-hover",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-medium text-text">
                    {c.customer_name || c.customer_number}
                  </span>
                  <span className="shrink-0 text-xs text-text-dim">{when(c.updated_at)}</span>
                </div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {c.needs_attention && <Badge tone="warning" icon={<AlertCircle size={12} />}>Waiting for you</Badge>}
                  {c.is_simulated && <Badge tone="info" icon={<FlaskConical size={12} />}>Test</Badge>}
                  {c.opted_out && <Badge tone="danger">Opted out</Badge>}
                  {!c.window_open && <Badge icon={<Clock size={12} />}>24h window closed</Badge>}
                </div>
              </button>
            ))}
          </Card>

          <Card className="min-h-[20rem] p-4">
            {!open ? (
              <p className="pt-16 text-center text-sm text-text-dim">Choose a conversation to read it.</p>
            ) : (
              <div className="space-y-3">
                <div className="border-b border-border pb-3">
                  <p className="text-sm font-semibold text-text">{open.customer_name || open.customer_number}</p>
                  <p className="text-xs text-text-dim">{open.customer_number}</p>
                  {open.needs_attention && open.attention_reason && (
                    <p className="mt-2 rounded-ctl bg-warning/10 px-3 py-2 text-xs text-warning">{open.attention_reason}</p>
                  )}
                </div>
                <div className="space-y-2 rounded-ctl bg-[#efeae2] p-3">
                  {messages.map((m) => (
                    <WhatsAppBubble
                      key={m.id}
                      agentId={agent?.id ?? ""}
                      from={m.direction === "in" ? "customer" : "business"}
                      text={m.body ?? (m.media ? null : `[${m.kind}]`)}
                      media={m.media}
                      buttons={m.buttons}
                      footer={
                        <>
                          {when(m.created_at)}
                          {m.direction === "out" && ` · ${m.sender === "ai" ? "AI · " : ""}${STATUS_WORDS[m.status] ?? m.status}`}
                          {m.error && m.direction === "out" && <span className="block text-danger">{m.error}</span>}
                        </>
                      }
                    />
                  ))}
                </div>
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
