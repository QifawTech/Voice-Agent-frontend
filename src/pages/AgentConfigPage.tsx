import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Radio } from "lucide-react";
import PageHeader from "@/components/shared/PageHeader";
import LoadingSpinner from "@/components/shared/LoadingSpinner";
import { listAgents } from "@/api/reminders";
import AgentVoiceCard from "@/components/reminders/AgentVoiceCard";
import AgentCallStyleCard from "@/components/reminders/AgentCallStyleCard";
import AgentTestCard from "@/components/reminders/AgentTestCard";
import AgentTapRepliesCard from "@/components/reminders/AgentTapRepliesCard";
import type { Agent } from "@/types/reminder";

/**
 * Agent config — how a reminder call sounds.
 *
 * The problem: the owner tunes how the call sounds again and again (a slower
 * voice for Amma, a gentler tone, her son's name when she asks who is
 * calling) and wants to hear the result straight away. Those three cards
 * used to sit above three long forms for the WhatsApp number, email password
 * and caller number, which are set once. The forms now have their own page,
 * Channel config (ChannelConfigPage.tsx).
 *
 * What is here: the voice, the call style, and the test call that lets the
 * owner hear both.
 */
export default function AgentConfigPage() {
  const { slug } = useParams<{ slug: string }>();
  const [agent, setAgent] = useState<Agent | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const agents = await listAgents();
        const found = agents.find((a) => a.slug === slug);
        if (!cancelled) {
          if (found) setAgent(found);
          else setError("That agent does not exist.");
        }
      } catch {
        if (!cancelled) setError("Could not load this agent's settings.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Agent config"
        subtitle={`How ${agent?.name || "this agent"} sounds when it rings someone, and a test call to hear it.`}
      />

      {error && (
        <div
          role="alert"
          className="rounded-ctl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          {error}
        </div>
      )}

      {agent && (
        <div className="space-y-5">
          {/* Both cards save into the same voice_config. onSaved keeps the
              page's copy current, so each card saves on top of the other's
              latest change instead of the copy from when the page opened. */}
          <AgentVoiceCard agent={agent} onSaved={setAgent} />
          <AgentCallStyleCard agent={agent} onSaved={setAgent} />
          <AgentTapRepliesCard agent={agent} onSaved={setAgent} />
          <AgentTestCard agent={agent} />

          <p className="flex items-start gap-2 text-sm text-text-dim">
            <Radio size={14} className="mt-0.5 shrink-0" />
            <span>
              The WhatsApp number, email address and caller number are in{" "}
              <Link
                to={`/a/${agent.slug}/channels`}
                className="font-medium text-accent hover:underline"
              >
                Channel config
              </Link>
              .
            </span>
          </p>
        </div>
      )}
    </div>
  );
}
