import { useCallback, useEffect, useState } from "react";
import { listAccounts, updateAccount } from "@/api/accounts";
import { readGreetingSetup, readDefaultGreeting } from "@/types/account";
import type { Account, GreetingMode } from "@/types/account";

/**
 * Resolves "has this account set up how their opening greeting is produced?"
 *
 * The choice lives on the account (voice_config.greeting_setup). Unlike tenancy,
 * a logged-in user always has an account here, so there is no localStorage
 * parking — we read the account, and write straight back to it.
 *
 * Setup is REQUIRED: every account must pick a mode before the agent should
 * greet callers with anything other than a bare fallback, so the modal this
 * drives is not dismissable (see GreetingSetupModal `required`).
 */
export function useGreetingSetup() {
  const [account, setAccount] = useState<Account | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(() => {
    setLoading(true);
    listAccounts(1, 1)
      .then((r) => setAccount(r.accounts[0] ?? null))
      .catch(() => setAccount(null))
      .finally(() => setLoading(false));
  }, []);

  useEffect(reload, [reload]);

  const setup = readGreetingSetup(account?.voice_config);
  const isConfigured = setup !== null;

  /**
   * Persist the chosen mode. For "default" we also store the welcome text; it
   * is written as the flat voice_config.greeting, which the agent applies to
   * every language (resolve_language_config falls back to it).
   */
  const save = useCallback(
    async (mode: GreetingMode, welcomeText?: string) => {
      if (!account) throw new Error("No account to configure.");
      const voiceConfig: Record<string, unknown> = {
        ...(account.voice_config ?? {}),
        greeting_setup: { mode, configured: true },
      };
      if (mode === "default" && welcomeText !== undefined) {
        voiceConfig.greeting = welcomeText.trim();
      }
      const updated = await updateAccount(account.id, { voice_config: voiceConfig });
      setAccount(updated);
    },
    [account],
  );

  return {
    account,
    loading,
    isConfigured,
    mode: setup?.mode ?? null,
    currentWelcome: readDefaultGreeting(account?.voice_config),
    /** True once we know an account exists and has not finished greeting setup. */
    shouldPrompt: !loading && !!account && !isConfigured,
    save,
    reload,
  };
}
