import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { PhoneIncoming, PhoneOutgoing, Trash2, Plus, Power } from "lucide-react";
import Button from "@/components/shared/Button";
import { Card, CardBody, CardHeader } from "@/components/shared/Card";
import { deleteAgent, updateAgent } from "@/api/reminders";
import { useAgentStore } from "@/stores/agentStore";
import type { Agent } from "@/types/reminder";

/**
 * Every agent on the account, and the way to delete one.
 *
 * The problem: an agent set up by mistake, or no longer needed, had no way to
 * go away. It sat in the switcher forever, and a reminders agent kept ringing
 * Amma at 21:00 every night until somebody edited the database.
 *
 * Deleting is deliberately two steps — press Delete, then type the agent's
 * name — because it cannot be undone and it stops real reminders to real
 * people. The confirm box says exactly that, in the words the owner will
 * recognise, before anything happens.
 *
 * What the server does: the agent disappears and sends nothing more, waiting
 * reminders and payment chases are cancelled with a reason, saved WhatsApp and
 * email passwords are erased, and the history of what was already sent or paid
 * is kept.
 *
 * Switching off is the other way out, and it is not final. The plan decides how
 * many agents may be on at once (Starter 1, Growth 3, Pro any number), so a
 * Starter owner who wants to try Vasool switches the restaurant agent off and
 * the Vasool one on. The switched-off agent keeps its setup. When the plan is
 * full, the server refuses to switch one on and says why; that sentence is
 * shown here as it is.
 */

const KIND: Record<Agent["type"], { label: string; stops: string }> = {
  restaurant: {
    label: "Restaurant · answers calls",
    stops:
      "It disappears from your dashboard. Your phone line and website widget belong to the account, so they keep working.",
  },
  nudge: {
    label: "Reminders · makes calls",
    stops:
      "Every reminder on it stops: nothing more is called, sent on WhatsApp or emailed.",
  },
  vasool: {
    label: "Payment reminders · makes calls",
    stops:
      "Every payment reminder on it stops: no customer is chased again.",
  },
  sales: {
    label: "WhatsApp sales · answers messages",
    stops:
      "It stops answering customers on WhatsApp, and its saved WhatsApp token is erased. Past conversations are kept.",
  },
};

const inputClass =
  "w-full rounded-ctl border border-border bg-bg-card px-3 py-2 text-sm text-text outline-none focus:border-danger";

export default function AgentsCard() {
  const navigate = useNavigate();
  const agents = useAgentStore((s) => s.agents);
  const loaded = useAgentStore((s) => s.loaded);
  const currentSlug = useAgentStore((s) => s.currentSlug);
  const removeAgent = useAgentStore((s) => s.remove);
  const replaceAgent = useAgentStore((s) => s.replace);

  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  function startConfirm(agent: Agent) {
    setConfirmingId(agent.id);
    setTyped("");
    setMessage(null);
  }

  async function toggleActive(agent: Agent) {
    setSwitchingId(agent.id);
    setMessage(null);
    try {
      const updated = await updateAgent(agent.id, { is_active: !agent.is_active });
      replaceAgent(updated);
      setMessage({
        ok: true,
        text: updated.is_active
          ? `${agent.name} is on.`
          : `${agent.name} is off. Its setup is kept; switch it on again any time.`,
      });
    } catch (e) {
      const detail = (e as { response?: { data?: { detail?: unknown } } })?.response?.data
        ?.detail;
      setMessage({
        ok: false,
        text:
          typeof detail === "string"
            ? detail
            : `Could not switch ${agent.name} ${agent.is_active ? "off" : "on"}. Try again.`,
      });
    } finally {
      setSwitchingId(null);
    }
  }

  async function confirmDelete(agent: Agent) {
    setBusy(true);
    setMessage(null);
    try {
      const result = await deleteAgent(agent.id);
      removeAgent(agent.id);
      setConfirmingId(null);
      const stopped =
        result.cancelled === 0
          ? "Nothing was waiting to go out."
          : `${result.cancelled} waiting ${
              result.cancelled === 1 ? "reminder was" : "reminders were"
            } stopped.`;
      setMessage({ ok: true, text: `${agent.name} was deleted. ${stopped}` });
      // Deleting the agent you are standing in would leave the sidebar
      // pointing at nothing.
      if (currentSlug === agent.slug) navigate("/settings", { replace: true });
    } catch (e) {
      const detail = (e as { response?: { data?: { detail?: unknown } } })?.response?.data
        ?.detail;
      setMessage({
        ok: false,
        text: typeof detail === "string" ? detail : `Could not delete ${agent.name}. Try again.`,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader
        title="Agents"
        subtitle="Every job this account runs. Switch one off to make room for another, or delete one you no longer need."
        action={
          <Button size="sm" variant="secondary" icon={<Plus size={13} />} onClick={() => navigate("/agents/new")}>
            Add an agent
          </Button>
        }
      />
      <CardBody className="space-y-3 pt-4">
        {message && (
          <p
            role="status"
            className={
              message.ok
                ? "rounded-ctl border border-success/25 bg-success/10 px-3 py-2 text-sm text-success"
                : "rounded-ctl border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
            }
          >
            {message.text}
          </p>
        )}

        {loaded && agents.length === 0 && (
          <p className="text-sm text-text-muted">No agents yet.</p>
        )}

        <ul className="divide-y divide-border rounded-ctl border border-border">
          {agents.map((agent) => {
            const confirming = confirmingId === agent.id;
            const matches = typed.trim() === agent.name.trim();
            return (
              <li key={agent.id} className="px-4 py-3">
                <div className="flex items-center gap-3">
                  {agent.type === "restaurant" ? (
                    <PhoneIncoming size={15} className="shrink-0 text-text-dim" />
                  ) : (
                    <PhoneOutgoing size={15} className="shrink-0 text-text-dim" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-text">{agent.name}</p>
                    <p className="truncate text-xs text-text-dim">
                      {KIND[agent.type].label}
                      {!agent.is_active && " · Off"}
                    </p>
                  </div>
                  {!confirming && (
                    <Button
                      size="sm"
                      variant={agent.is_active ? "ghost" : "secondary"}
                      icon={<Power size={13} />}
                      loading={switchingId === agent.id}
                      onClick={() => void toggleActive(agent)}
                      aria-label={`${agent.is_active ? "Switch off" : "Switch on"} ${agent.name}`}
                    >
                      {agent.is_active ? "Switch off" : "Switch on"}
                    </Button>
                  )}
                  {!confirming && (
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={<Trash2 size={13} />}
                      onClick={() => startConfirm(agent)}
                      aria-label={`Delete ${agent.name}`}
                    >
                      Delete
                    </Button>
                  )}
                </div>

                {confirming && (
                  <div className="mt-3 space-y-3 rounded-ctl border border-danger/30 bg-danger/5 p-3">
                    <p className="text-sm text-text">
                      Delete <strong>{agent.name}</strong>? {KIND[agent.type].stops}
                    </p>
                    <p className="text-xs text-text-dim">
                      What was already sent, answered or paid is kept as a record. This cannot be
                      undone.
                    </p>
                    <label className="block text-xs text-text-muted">
                      Type <strong className="text-text">{agent.name}</strong> to confirm
                      <input
                        autoFocus
                        value={typed}
                        onChange={(e) => setTyped(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && matches && !busy) void confirmDelete(agent);
                          if (e.key === "Escape") setConfirmingId(null);
                        }}
                        className={`${inputClass} mt-1.5`}
                        aria-label={`Type ${agent.name} to confirm`}
                      />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="danger"
                        icon={<Trash2 size={13} />}
                        disabled={!matches}
                        loading={busy}
                        onClick={() => void confirmDelete(agent)}
                      >
                        Delete agent
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setConfirmingId(null)} disabled={busy}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </CardBody>
    </Card>
  );
}
