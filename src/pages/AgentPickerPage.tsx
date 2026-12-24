import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { PhoneIncoming, PhoneOutgoing, MessageCircle, Loader2, Building2 } from "lucide-react";
import axios from "axios";
import PageHeader from "@/components/shared/PageHeader";
import Button from "@/components/shared/Button";
import EmptyState from "@/components/shared/EmptyState";
import { createAgent } from "@/api/reminders";
import { useAgentStore } from "@/stores/agentStore";
import { useAuthStore } from "@/stores/authStore";
import type { AgentType } from "@/types/reminder";

/**
 * The switchboard: choosing what a new agent does.
 *
 * Its real job is teaching the one distinction everything else depends on —
 * a restaurant agent WAITS for a call, a reminders agent MAKES one. Every
 * generic card-grid picker hides that behind feature bullets. This one leads
 * with it, by marking each row Incoming or Outgoing and showing a real line
 * the agent would actually say.
 *
 * Only the types that work are listed. A greyed-out "coming soon" row costs
 * more trust than it buys, which is why Vasool was absent until phase 5 and
 * appears here now that it exists.
 */

interface Choice {
  type: AgentType;
  direction: "Incoming" | "Outgoing" | "Chat";
  title: string;
  /** What it does, in the fewest words that are still true. */
  does: string;
  detail: string;
  line: string;
  defaultName: string;
}

const CHOICES: Choice[] = [
  {
    type: "restaurant",
    direction: "Incoming",
    title: "Restaurant",
    does: "Answers your phone",
    detail: "Takes the order, sends it to your kitchen",
    line: "Welcome to Spice Garden! What would you like to order?",
    defaultName: "My restaurant",
  },
  {
    type: "nudge",
    direction: "Outgoing",
    title: "Reminders",
    does: "Calls you",
    detail: "Bills, medicine and renewals",
    line: "Your electricity bill is due on the 5th. Shall I remind you again?",
    defaultName: "My reminders",
  },
  {
    type: "vasool",
    direction: "Outgoing",
    title: "Payment reminders",
    does: "Calls your customers",
    detail: "Chases unpaid invoices for you",
    line: "Your October bill is ₹4,500 and it was due on the 5th.",
    defaultName: "Payment reminders",
  },
  {
    type: "sales",
    direction: "Chat",
    title: "WhatsApp sales",
    does: "Answers people who message you",
    detail: "From your ad or website button, on your own WhatsApp number",
    line: "Hello! Thanks for messaging us. How can we help you today?",
    defaultName: "WhatsApp sales",
  },
];

export default function AgentPickerPage() {
  const navigate = useNavigate();
  const addAgent = useAgentStore((s) => s.add);
  const existing = useAgentStore((s) => s.agents);
  const user = useAuthStore((s) => s.user);

  const [picked, setPicked] = useState<Choice | null>(null);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create(choice: Choice, agentName: string) {
    setSaving(true);
    setError(null);
    try {
      const agent = await createAgent({
        type: choice.type,
        name: agentName.trim() || choice.defaultName,
      });
      addAgent(agent);
      // Land on the page that answers the question each agent exists for.
      // A restaurant owner wants today's numbers; someone who just made a
      // reminders agent wants the agenda; a business chasing money wants to
      // see the pile of it.
      const landing: Record<string, string> = {
        nudge: "reminders",
        vasool: "outstanding",
        restaurant: "dashboard",
        sales: "sales-test",
      };
      navigate(`/a/${agent.slug}/${landing[agent.type] ?? "dashboard"}`);
    } catch (err) {
      setSaving(false);
      if (axios.isAxiosError(err) && err.response?.data?.detail) {
        const detail = err.response.data.detail;
        setError(typeof detail === "string" ? detail : "Could not create that agent.");
      } else {
        setError("Could not create that agent.");
      }
    }
  }

  // An agent belongs to an account, and a freshly registered login has none
  // until they make one. Saying so here is better than letting someone pick an
  // agent, name it, press Create and only then be told it has nowhere to go.
  // A super admin has no account of their own either, by design.
  const isSuperAdmin = user?.role === "super_admin";
  if (user && !user.account_id && !isSuperAdmin) {
    return (
      <div className="space-y-6">
        <PageHeader title="Add an agent" />
        <EmptyState
          icon={<Building2 size={22} />}
          title="Set up your account first"
          description="An agent belongs to an account, and this login does not have one yet. It takes one step, and then you can add as many agents as you like."
          action={
            <Link to="/accounts">
              <Button variant="primary">Set up my account</Button>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Add an agent"
        subtitle={
          existing.length === 0
            ? "Pick what you want your voice agent to do."
            : "One account can run several. Pick what this one does."
        }
      />

      {error && (
        <div
          role="alert"
          className="rounded-ctl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          {error}
        </div>
      )}

      {/* The dark band, reused from the dashboard rather than invented here,
          so setting up and daily use look like one machine. */}
      <div className="overflow-hidden rounded-xl bg-[#14161a] text-white">
        <div className="border-b border-white/10 px-5 py-4">
          <p className="text-sm font-medium text-white/90">
            What should this agent do?
          </p>
          <p className="mt-0.5 text-xs text-white/50">
            Some wait for a call or a message. Others make the call.
          </p>
        </div>

        <ul className="divide-y divide-white/10">
          {CHOICES.map((choice) => {
            const Icon =
              choice.direction === "Chat"
                ? MessageCircle
                : choice.direction === "Incoming"
                  ? PhoneIncoming
                  : PhoneOutgoing;
            const isPicked = picked?.type === choice.type;

            return (
              <li key={choice.type}>
                <div className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center">
                  <div className="flex w-28 shrink-0 items-center gap-2">
                    <Icon size={15} className="shrink-0 text-white/50" strokeWidth={2} />
                    <span className="text-xs font-medium uppercase tracking-wide text-white/50">
                      {choice.direction}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-semibold text-white">
                      {choice.title}
                    </p>
                    <p className="text-sm text-white/60">{choice.does}</p>
                    <p className="mt-1.5 truncate text-sm italic text-white/40">
                      “{choice.line}”
                    </p>
                    <p className="mt-1 text-xs text-white/40">{choice.detail}</p>
                  </div>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      setPicked(choice);
                      setName(choice.defaultName);
                    }}
                    className="shrink-0 rounded-ctl bg-white/10 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-white/20 disabled:opacity-50"
                  >
                    {isPicked ? "Selected" : "Set up"}
                  </button>
                </div>

                {isPicked && (
                  <form
                    className="flex flex-col gap-3 border-t border-white/10 bg-white/[0.03] px-5 py-4 sm:flex-row sm:items-end"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void create(choice, name);
                    }}
                  >
                    <div className="min-w-0 flex-1">
                      <label
                        htmlFor="agent-name"
                        className="block text-xs font-medium text-white/60"
                      >
                        What should we call it?
                      </label>
                      <input
                        id="agent-name"
                        autoFocus
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        maxLength={255}
                        className="mt-1.5 w-full rounded-ctl border border-white/15 bg-white/5 px-3 py-2 text-sm text-white placeholder-white/30 outline-none focus:border-white/40"
                        placeholder={choice.defaultName}
                      />
                      <p className="mt-1.5 text-xs text-white/40">
                        Only you see this. It is how you tell your agents apart.
                      </p>
                    </div>
                    <button
                      type="submit"
                      disabled={saving}
                      className="flex shrink-0 items-center justify-center gap-2 rounded-ctl bg-white px-4 py-2 text-sm font-semibold text-[#14161a] transition-opacity hover:opacity-90 disabled:opacity-50"
                    >
                      {saving && <Loader2 size={15} className="animate-spin" />}
                      Create
                    </button>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <p className="text-sm text-text-dim">
        One account can run several. A shop that answers WhatsApp enquiries
        and is owed money by three customers needs one login and two agents —
        not two products.
      </p>
    </div>
  );
}
