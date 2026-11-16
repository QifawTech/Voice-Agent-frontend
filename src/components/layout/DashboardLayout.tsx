import { Outlet, Navigate, useLocation, useParams } from "react-router-dom";
import { useEffect, useState } from "react";
import { useAuthStore } from "@/stores/authStore";
import { useAgentStore } from "@/stores/agentStore";
import Sidebar from "./Sidebar";
import Header from "./Header";
import LoadingSpinner from "@/components/shared/LoadingSpinner";
import TenancyPromptModal from "@/components/TenancyPromptModal";
import TenancyBanner from "@/components/TenancyBanner";
import GreetingSetupModal from "@/components/GreetingSetupModal";
import { useTenancy } from "@/hooks/useTenancy";
import { useGreetingSetup } from "@/hooks/useGreetingSetup";

export default function DashboardLayout() {
  const { token, user, userLoading, loadUser } = useAuthStore();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { pathname } = useLocation();
  const { slug } = useParams<{ slug?: string }>();
  const loadAgents = useAgentStore((s) => s.load);
  const agentsLoaded = useAgentStore((s) => s.loaded);
  const selectBySlug = useAgentStore((s) => s.selectBySlug);
  // Asked once across the whole app, not per page, and never blocking.
  const tenancy = useTenancy();
  // Greeting setup is required. Gate it behind the tenancy question so the two
  // modals never stack — tenancy first, then greeting.
  const greeting = useGreetingSetup();

  useEffect(() => {
    if (token && !user && !userLoading) {
      loadUser();
    }
  }, [token, user, userLoading, loadUser]);

  // Close the mobile drawer on navigation so it never covers the new page.
  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (token && !agentsLoaded) void loadAgents();
  }, [token, agentsLoaded, loadAgents]);

  // The URL is what decides which agent you are in, not a click — a bookmarked
  // /a/my-reminders/reminders has to open the right sidebar on a cold load.
  useEffect(() => {
    selectBySlug(slug ?? null);
  }, [slug, selectBySlug]);

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (userLoading || (!user && token)) {
    return <LoadingSpinner className="h-screen" />;
  }

  return (
    <div className="flex h-screen overflow-hidden bg-bg">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden
        />
      )}

      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        <Header onMenuClick={() => setSidebarOpen(true)} />

        <main className="relative flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
            {/* Stays until answered, so dismissing is never a dead end. */}
            {tenancy.needsChoice && !tenancy.shouldPrompt && (
              <TenancyBanner onOpen={tenancy.reopen} className="mb-6" />
            )}
            <Outlet />
          </div>
        </main>
      </div>

      <TenancyPromptModal
        open={tenancy.shouldPrompt}
        onChoose={tenancy.choose}
        onDismiss={tenancy.dismiss}
      />

      <GreetingSetupModal
        open={!tenancy.shouldPrompt && greeting.shouldPrompt}
        accountName={greeting.account?.name ?? "your business"}
        currentWelcome={greeting.currentWelcome}
        onSave={greeting.save}
      />
    </div>
  );
}
