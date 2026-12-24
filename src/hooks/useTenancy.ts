import { useCallback, useEffect, useState } from "react";
import { listAccounts, updateAccount } from "@/api/accounts";
import type { Account, TenancyType } from "@/types/account";

const PENDING_KEY = "pending_tenancy_type";
const DISMISSED_KEY = "tenancy_prompt_dismissed";

/** Fired when the answer is changed somewhere else, such as the restaurant's Agent config. */
export const TENANCY_CHANGED_EVENT = "tenancy-changed";

/**
 * Resolves "has this account said whether it's single or multi account?"
 *
 * The choice lives on the account (accounts.tenancy_type, NULL = unanswered).
 * A brand-new user has no account yet, so their answer is parked in
 * localStorage and applied to the first account they create — that way we can
 * ask the question early without forcing them to create an account first.
 */
export function useTenancy() {
  const [account, setAccount] = useState<Account | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState<TenancyType | null>(
    () => (localStorage.getItem(PENDING_KEY) as TenancyType) || null,
  );
  const [dismissed, setDismissed] = useState(
    () => localStorage.getItem(DISMISSED_KEY) === "1",
  );

  const reload = useCallback(() => {
    setLoading(true);
    listAccounts(1, 1)
      .then((r) => setAccount(r.accounts[0] ?? null))
      .catch(() => setAccount(null))
      .finally(() => setLoading(false));
  }, []);

  useEffect(reload, [reload]);

  useEffect(() => {
    window.addEventListener(TENANCY_CHANGED_EVENT, reload);
    return () => window.removeEventListener(TENANCY_CHANGED_EVENT, reload);
  }, [reload]);

  /** The effective answer, from the account if it exists, else the parked one. */
  const tenancyType: TenancyType | null =
    (account?.tenancy_type as TenancyType | null) ?? pending ?? null;

  const isResolved = tenancyType !== null;

  /** Save the choice. Writes to the account when there is one. */
  const choose = useCallback(
    async (t: TenancyType) => {
      if (account) {
        const updated = await updateAccount(account.id, { tenancy_type: t });
        setAccount(updated);
        localStorage.removeItem(PENDING_KEY);
        setPending(null);
      } else {
        // No account yet — remember it and apply it at creation time.
        localStorage.setItem(PENDING_KEY, t);
        setPending(t);
      }
      localStorage.removeItem(DISMISSED_KEY);
      setDismissed(false);
    },
    [account],
  );

  const dismiss = useCallback(() => {
    localStorage.setItem(DISMISSED_KEY, "1");
    setDismissed(true);
  }, []);

  /** Bring the prompt back — from the banner, or from voice agent setup. */
  const reopen = useCallback(() => {
    localStorage.removeItem(DISMISSED_KEY);
    setDismissed(false);
  }, []);

  return {
    account,
    loading,
    tenancyType,
    isResolved,
    /** True once we know they haven't answered and haven't waved us away. */
    shouldPrompt: !loading && !isResolved && !dismissed,
    /** True when they haven't answered, regardless of dismissal. */
    needsChoice: !loading && !isResolved,
    choose,
    dismiss,
    reopen,
    reload,
  };
}

/** Consumed by the account-create form so a parked choice is applied. */
export function takePendingTenancy(): TenancyType | null {
  const v = localStorage.getItem(PENDING_KEY) as TenancyType | null;
  return v || null;
}

export function clearPendingTenancy() {
  localStorage.removeItem(PENDING_KEY);
}
