import { create } from "zustand";
import type { Agent } from "@/types/reminder";
import { listAgents } from "@/api/reminders";

/**
 * Which agent you are currently inside.
 *
 * The problem this solves: one person can own a restaurant and also want
 * reminders about their own electricity bill. Those are two different jobs
 * with two different sidebars, and the sidebar has to know which one you are
 * looking at before it can draw itself.
 *
 * The slug in the URL is the source of truth, not this store — a bookmarked
 * /a/my-reminders/reminders must open the right agent on a cold load, before
 * any click has happened. `selectBySlug` is how the layout reconciles the two.
 */
interface AgentState {
  agents: Agent[];
  currentSlug: string | null;
  loading: boolean;
  loaded: boolean;

  load: () => Promise<void>;
  selectBySlug: (slug: string | null) => void;
  current: () => Agent | null;
  /** Everything except the agent you are in — what the switcher offers. */
  others: () => Agent[];
  /** Added after creating one, so the switcher updates without a refetch. */
  add: (agent: Agent) => void;
  replace: (agent: Agent) => void;
  /** After deleting one, so the switcher forgets it without a refetch. */
  remove: (agentId: string) => void;
  reset: () => void;
}

export const useAgentStore = create<AgentState>((set, get) => ({
  agents: [],
  currentSlug: null,
  loading: false,
  loaded: false,

  load: async () => {
    set({ loading: true });
    try {
      const agents = await listAgents();
      set({ agents, loading: false, loaded: true });
    } catch {
      // An account with no agents yet is the normal first-run state, not an
      // error worth showing. The switchboard is what handles the empty case.
      set({ agents: [], loading: false, loaded: true });
    }
  },

  selectBySlug: (slug) => set({ currentSlug: slug }),

  current: () => {
    const { agents, currentSlug } = get();
    if (!currentSlug) return null;
    return agents.find((a) => a.slug === currentSlug) ?? null;
  },

  others: () => {
    const { agents, currentSlug } = get();
    return agents.filter((a) => a.slug !== currentSlug);
  },

  add: (agent) => set((s) => ({ agents: [...s.agents, agent] })),

  replace: (agent) =>
    set((s) => ({
      agents: s.agents.map((a) => (a.id === agent.id ? agent : a)),
    })),

  remove: (agentId) =>
    set((s) => ({ agents: s.agents.filter((a) => a.id !== agentId) })),

  reset: () => set({ agents: [], currentSlug: null, loaded: false }),
}));
