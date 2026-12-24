import { useEffect, useState } from "react";
import { useAuthStore } from "@/stores/authStore";
import { useAgentStore } from "@/stores/agentStore";
import { getAccount } from "@/api/accounts";
import type { Account } from "@/types/account";
import LoadingSpinner from "@/components/shared/LoadingSpinner";
import DashboardPage from "@/pages/DashboardPage";
import AccountHomePage from "@/pages/AccountHomePage";

/**
 * /dashboard — what you see with no agent chosen.
 *
 * Normally that is the account home: a list of your agents. Two kinds of
 * login still get the old restaurant dashboard:
 *
 * - Super admins. Their job is every account, not one account's agents, and
 *   that page already handles picking an account.
 * - Older restaurant accounts that were set up before agents existed. Their
 *   restaurant settings are on the account (an API address is filled in) but
 *   no restaurant agent was ever created, so there is no agent dashboard to
 *   send them to. Showing them the list would hide their calls and orders.
 *
 * A login with no account yet also stays on the old page, which already
 * explains how to set one up.
 */
export default function DashboardRoute() {
  const user = useAuthStore((s) => s.user);
  const agents = useAgentStore((s) => s.agents);
  const agentsLoaded = useAgentStore((s) => s.loaded);
  const [account, setAccount] = useState<Account | null>(null);
  const [accountLoaded, setAccountLoaded] = useState(false);

  const accountId = user?.role === "super_admin" ? null : user?.account_id ?? null;

  useEffect(() => {
    if (!accountId) return;
    let cancelled = false;
    getAccount(accountId)
      .then((a) => !cancelled && setAccount(a))
      .catch(() => {})
      .finally(() => !cancelled && setAccountLoaded(true));
    return () => {
      cancelled = true;
    };
  }, [accountId]);

  if (!user) return <LoadingSpinner />;
  if (!accountId) return <DashboardPage />;
  if (!agentsLoaded || !accountLoaded) return <LoadingSpinner />;

  const hasRestaurantAgent = agents.some((a) => a.type === "restaurant");
  const isOlderRestaurantAccount = !!account?.api_base_url && !hasRestaurantAgent;
  if (isOlderRestaurantAccount) return <DashboardPage />;

  return <AccountHomePage accountName={account?.name} />;
}
